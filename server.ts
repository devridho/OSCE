import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type VoiceProfile = 'announcer' | 'female' | 'male';

const VOICE_PROFILES: Record<
  VoiceProfile,
  { voiceName: string; edgeVoice: string; edgeRate: string; edgePitch: string; style: string }
> = {
  announcer: {
    voiceName: 'Kore',
    edgeVoice: 'id-ID-GadisNeural',
    edgeRate: '+2%',
    edgePitch: '+3Hz',
    style:
      'Penyiar informasi perempuan Indonesia yang jelas, ramah, tenang, dan profesional untuk pengumuman resmi ujian OSCE Teman Farmasi.',
  },
  female: {
    voiceName: 'Zephyr',
    edgeVoice: 'id-ID-GadisNeural',
    edgeRate: '+7%',
    edgePitch: '+0Hz',
    style:
      'Suara perempuan Indonesia dewasa yang natural, jelas, sopan, dan komunikatif dalam percakapan konsultasi farmasi.',
  },
  male: {
    voiceName: 'Charon',
    edgeVoice: 'id-ID-ArdiNeural',
    edgeRate: '+7%',
    edgePitch: '+0Hz',
    style:
      'Suara laki-laki Indonesia dewasa yang natural, mantap, jelas, dan komunikatif dalam percakapan konsultasi farmasi.',
  },
};

interface CachedAudioClip {
  buffer: Buffer;
  mimeType: string;
}

// Server-side LRU cache for generated audio clips (instant repeat playback across all devices)
const MAX_TTS_CACHE_ITEMS = 260;
const ttsCache = new Map<string, CachedAudioClip>();

function getCachedAudio(key: string): CachedAudioClip | undefined {
  const hit = ttsCache.get(key);
  if (!hit) return undefined;
  ttsCache.delete(key);
  ttsCache.set(key, hit);
  return hit;
}

function setCachedAudio(key: string, clip: CachedAudioClip): void {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  } else if (ttsCache.size >= MAX_TTS_CACHE_ITEMS) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
  ttsCache.set(key, clip);
}

// Track per-model 429 cooldowns so Gemini fallback never wastes latency on an exhausted model
const ttsModelCooldownUntil = new Map<string, number>();

// Persistent warm MsEdgeTTS clients per voice profile — eliminates 400–800ms WebSocket handshake on every reply!
const warmEdgeClients = new Map<VoiceProfile, Promise<MsEdgeTTS>>();
const inFlightEdgeSynthesis = new Map<string, Promise<CachedAudioClip>>();

function resetWarmEdgeClient(profile: VoiceProfile, failedClient?: Promise<MsEdgeTTS>): void {
  const current = warmEdgeClients.get(profile);
  if (failedClient && current && current !== failedClient) return;
  if (current) {
    warmEdgeClients.delete(profile);
    void current
      .then((c) => {
        try {
          c.close();
        } catch {
          // ignore
        }
      })
      .catch(() => {});
  }
}

function getWarmEdgeClient(profile: VoiceProfile): Promise<MsEdgeTTS> {
  const existing = warmEdgeClients.get(profile);
  if (existing) return existing;

  const cfg = VOICE_PROFILES[profile];
  const initPromise = (async () => {
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 6500, synthesisTimeoutMs: 14000 });
    await tts.setMetadata(cfg.edgeVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    return tts;
  })();

  initPromise.catch(() => {
    resetWarmEdgeClient(profile, initPromise);
  });

  warmEdgeClients.set(profile, initPromise);
  return initPromise;
}

async function openEdgeAudioStream(
  text: string,
  profile: VoiceProfile,
): Promise<{ audioStream: NodeJS.ReadableStream; clientPromise: Promise<MsEdgeTTS> }> {
  const cfg = VOICE_PROFILES[profile];
  const clientPromise = getWarmEdgeClient(profile);
  const tts = await clientPromise;
  const { audioStream } = tts.toStream(text, {
    rate: cfg.edgeRate,
    pitch: cfg.edgePitch,
  });
  return { audioStream, clientPromise };
}

async function synthesizeEdgeNeuralAudio(
  text: string,
  profile: VoiceProfile,
): Promise<CachedAudioClip> {
  const cacheKey = `${profile}::${text}`;
  const cached = getCachedAudio(cacheKey);
  if (cached) return cached;

  const inFlight = inFlightEdgeSynthesis.get(cacheKey);
  if (inFlight) return inFlight;

  const task = (async (): Promise<CachedAudioClip> => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      let clientPromise: Promise<MsEdgeTTS> | undefined;
      try {
        const opened = await openEdgeAudioStream(text, profile);
        clientPromise = opened.clientPromise;
        const chunks: Buffer[] = [];
        for await (const chunk of opened.audioStream) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        const buffer = Buffer.concat(chunks);
        if (buffer.length < 128) {
          throw new Error('Empty Edge Neural TTS stream');
        }
        const clip: CachedAudioClip = { buffer, mimeType: 'audio/mpeg' };
        setCachedAudio(cacheKey, clip);
        return clip;
      } catch (err) {
        lastErr = err;
        resetWarmEdgeClient(profile, clientPromise);
      }
    }
    throw lastErr || new Error('Edge Neural TTS synthesis failed');
  })();

  inFlightEdgeSynthesis.set(cacheKey, task);
  try {
    return await task;
  } finally {
    if (inFlightEdgeSynthesis.get(cacheKey) === task) {
      inFlightEdgeSynthesis.delete(cacheKey);
    }
  }
}

function warmEdgeTtsInBackground(text: string, profile: VoiceProfile): void {
  const clean = text.trim().slice(0, 750);
  if (!clean) return;
  const cacheKey = `${profile}::${clean}`;
  if (ttsCache.has(cacheKey) || inFlightEdgeSynthesis.has(cacheKey)) return;
  void synthesizeEdgeNeuralAudio(clean, profile).catch(() => {});
}

let cachedAiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function sanitizeAudioMimeType(raw?: unknown): string {
  if (typeof raw !== 'string') return 'audio/webm';
  const base = raw.split(';')[0].trim().toLowerCase();
  const allowed = new Set([
    'audio/webm',
    'audio/mp4',
    'audio/m4a',
    'audio/aac',
    'audio/wav',
    'audio/x-wav',
    'audio/ogg',
    'audio/mpeg',
    'audio/mp3',
  ]);
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/m4a') return 'audio/mp4';
  return allowed.has(base) ? base : 'audio/webm';
}

interface NpcReplyPayload {
  utterance: string;
  stationTitle?: string;
  scenario?: string;
  patientOrProductData?: string[];
  npcName?: string;
  npcGender?: 'male' | 'female';
  npcRoleLabel?: string;
  patientAge?: string | null;
  isPatient?: boolean;
  npcGreeting?: string;
  clinicalProfile?: string;
  hiddenClues?: Array<{
    id: string;
    label: string;
    detail: string;
    keywords: string[];
    npcResponse: string;
  }>;
  unlockedClueIds?: string[];
  transcript?: Array<{ speaker: 'peserta' | 'npc'; text: string }>;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, ttsConfigured: Boolean(getGeminiClient()), sttConfigured: Boolean(getGeminiClient()) });
  });

  // 1a. Ultra-Low-Latency Progressive Streaming Neural TTS (starts playing on FIRST arriving MP3 packet ~150ms!)
  app.get('/api/tts/stream', async (req: Request, res: Response) => {
    const rawText = typeof req.query?.text === 'string' ? req.query.text.trim() : '';
    const rawProfile = typeof req.query?.profile === 'string' ? req.query.profile : '';
    const profile: VoiceProfile =
      rawProfile === 'male' || rawProfile === 'female' || rawProfile === 'announcer'
        ? rawProfile
        : 'announcer';

    if (!rawText) {
      res.status(400).end();
      return;
    }

    const text = rawText.slice(0, 750);
    const cacheKey = `${profile}::${text}`;
    const cached = getCachedAudio(cacheKey);
    if (cached) {
      res.setHeader('Content-Type', cached.mimeType);
      res.setHeader('Content-Length', String(cached.buffer.length));
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.end(cached.buffer);
      return;
    }

    // If a background warm synthesis is already running for this exact line, await & serve it immediately
    const existingInFlight = inFlightEdgeSynthesis.get(cacheKey);
    if (existingInFlight) {
      try {
        const clip = await existingInFlight;
        if (!res.headersSent) {
          res.setHeader('Content-Type', clip.mimeType);
          res.setHeader('Content-Length', String(clip.buffer.length));
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end(clip.buffer);
        }
        return;
      } catch {
        // Fall through to live streaming attempt below
      }
    }

    let streamedAny = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      let clientPromise: Promise<MsEdgeTTS> | undefined;
      try {
        const opened = await openEdgeAudioStream(text, profile);
        clientPromise = opened.clientPromise;
        const chunks: Buffer[] = [];

        for await (const chunk of opened.audioStream) {
          if (res.writableEnded || res.destroyed) break;
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          if (buf.length === 0) continue;
          if (!streamedAny) {
            streamedAny = true;
            res.setHeader('Content-Type', 'audio/mpeg');
            res.setHeader('Cache-Control', 'no-cache');
            res.flushHeaders?.();
          }
          chunks.push(buf);
          res.write(buf);
        }

        if (streamedAny) {
          const fullBuf = Buffer.concat(chunks);
          if (fullBuf.length >= 128) {
            setCachedAudio(cacheKey, { buffer: fullBuf, mimeType: 'audio/mpeg' });
          }
          if (!res.writableEnded) res.end();
          return;
        }
        throw new Error('Empty Edge TTS stream');
      } catch {
        resetWarmEdgeClient(profile, clientPromise);
        if (streamedAny) {
          if (!res.writableEnded) res.end();
          return;
        }
      }
    }

    if (!res.headersSent) {
      res.status(502).end();
    }
  });

  // 1b. Unified Cross-Device Neural Indonesian TTS Route (buffered fetch + prefetch cache + Gemini fallback)
  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const rawProfile = req.body?.profile;
      const profile: VoiceProfile =
        rawProfile === 'male' || rawProfile === 'female' || rawProfile === 'announcer'
          ? rawProfile
          : 'announcer';

      if (!rawText) {
        res.status(400).json({ error: 'Text is required for speech synthesis.' });
        return;
      }

      const text = rawText.slice(0, 750);
      const cacheKey = `${profile}::${text}`;
      const cached = getCachedAudio(cacheKey);
      if (cached) {
        res.setHeader('Content-Type', cached.mimeType);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.send(cached.buffer);
        return;
      }

      // Primary unified engine: Server-side Neural Indonesian TTS (id-ID-ArdiNeural male / id-ID-GadisNeural female)
      // Unlimited requests -> identical byte-for-byte audio & true gender on EVERY device (iOS, iPad, Mac, Windows, Android)
      let clip: CachedAudioClip | null = null;
      try {
        clip = await synthesizeEdgeNeuralAudio(text, profile);
      } catch (edgeErr) {
        console.warn('[/api/tts] Edge Neural TTS failed, attempting Gemini TTS fallback:', edgeErr instanceof Error ? edgeErr.message : edgeErr);
      }

      // Secondary fallback: Gemini 3.8 TTS if Edge Neural TTS ever has a transient network failure
      if (!clip) {
        const ai = getGeminiClient();
        if (ai) {
          const cfg = VOICE_PROFILES[profile];
          const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
          const now = Date.now();
          const activeTtsModels = ttsModels.filter((m) => (ttsModelCooldownUntil.get(m) ?? 0) <= now);
          for (const model of activeTtsModels) {
            try {
              const response = await ai.models.generateContent({
                model,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text,
                        speechMetadata: {
                          style: cfg.style,
                        },
                      },
                    ],
                  },
                ],
                config: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName: cfg.voiceName },
                    },
                  },
                },
              });

              const candidateAudio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
              if (candidateAudio) {
                clip = { buffer: Buffer.from(candidateAudio, 'base64'), mimeType: 'audio/wav' };
                break;
              }
            } catch (modelErr) {
              const errMsg = modelErr instanceof Error ? modelErr.message : String(modelErr);
              if (errMsg.includes('429') || errMsg.includes('RESOURCE_EXHAUSTED')) {
                ttsModelCooldownUntil.set(model, Date.now() + 15 * 60_000);
              }
            }
          }
        }
      }

      if (!clip) {
        res.status(502).json({ error: 'All server TTS engines unavailable.' });
        return;
      }

      setCachedAudio(cacheKey, clip);
      res.setHeader('Content-Type', clip.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(clip.buffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'TTS generation failed';
      console.error('[/api/tts] Error:', message);
      res.status(502).json({ error: message });
    }
  });

  // 2. Universal Cross-Device Audio Transcription Route (Works on macOS, iOS, iPadOS, Windows, Android)
  app.post('/api/stt', async (req: Request, res: Response) => {
    try {
      const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
      const mimeType = sanitizeAudioMimeType(req.body?.mimeType);

      if (!audioBase64 || audioBase64.length < 100) {
        res.status(400).json({ error: 'Rekaman suara terlalu pendek atau kosong.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ error: 'GEMINI_API_KEY tidak tersedia di server untuk transkripsi suara.' });
        return;
      }

      const sttPrompt =
        'Transkripsikan ucapan audio Bahasa Indonesia ini secara tepat dan bersih (konteks konsultasi apoteker OSCE). Kembalikan HANYA teks ucapan tanpa tanda kutip atau penjelasan. Jika hening/noise, kembalikan string kosong.';

      const sttModels = ['gemini-3.5-transcribe', 'gemini-3.1-flash-lite'] as const;
      let rawTranscript = '';
      let lastSttErr: unknown = null;

      for (const modelName of sttModels) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: audioBase64,
                  },
                },
                {
                  text: sttPrompt,
                },
              ],
            },
            ...(modelName === 'gemini-3.1-flash-lite'
              ? { config: { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } }
              : {}),
          });
          rawTranscript = (response.text || '').trim();
          break;
        } catch (err) {
          lastSttErr = err;
          console.warn(`[/api/stt] Model ${modelName} unavailable, trying fallback...`);
        }
      }

      if (!rawTranscript && lastSttErr) {
        throw lastSttErr;
      }

      const cleaned = rawTranscript
        .replace(/^["'“”]+|["'“”]+$/g, '')
        .replace(/^\[.*?(hening|silence|noise|musik|tidak terdengar).*?\]$/i, '')
        .trim();

      res.json({ transcript: cleaned });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transkripsi audio gagal';
      console.error('[/api/stt] Error:', message);
      res.status(502).json({ error: message });
    }
  });

  // 3. Dynamic Contextual NPC Dialogue Route (Answers strictly what the participant asked!)
  app.post('/api/npc-reply', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as NpcReplyPayload & { userUtterance?: string };
      const rawUtterance = typeof body.utterance === 'string' ? body.utterance : typeof body.userUtterance === 'string' ? body.userUtterance : '';
      const utterance = rawUtterance.trim();
      if (!utterance) {
        res.status(400).json({ error: 'Pertanyaan peserta tidak boleh kosong.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({ error: 'GEMINI_API_KEY tidak tersedia di server.' });
        return;
      }

      const hiddenClues = Array.isArray(body.hiddenClues) ? body.hiddenClues : [];
      const unlockedIds = new Set(Array.isArray(body.unlockedClueIds) ? body.unlockedClueIds : []);
      const recentHistory = Array.isArray(body.transcript) ? body.transcript.slice(-6) : [];

      const cluesPrompt = hiddenClues
        .map(
          (c) =>
            `- "${c.id}" (${c.label}): ${c.detail}`,
        )
        .join('\n');

      const historyText =
        recentHistory.length > 0
          ? recentHistory
              .map((m) => `${m.speaker === 'peserta' ? 'Apoteker' : body.npcName || 'NPC'}: ${m.text}`)
              .join('\n')
          : '(Awal percakapan)';

      const ageText = body.patientAge ? `, Usia ${body.patientAge} tahun` : '';
      const systemInstruction = `Anda karakter NPC OSCE Farmasi UKMPPAI Teman Farmasi.
Identitas: ${body.npcName || 'Pasien'}${ageText} (${body.npcGender === 'male' ? 'Laki-laki' : 'Perempuan'}, ${body.npcRoleLabel || 'Pasien'}).
Kasus: ${body.stationTitle || 'Konsultasi Farmasi'} — ${body.scenario || ''}
Data: ${(body.patientOrProductData || []).join(' | ')}
${body.clinicalProfile ? `Profil Klinis:\n${body.clinicalProfile}\n` : ''}Hidden Clues:
${cluesPrompt || '(Tidak ada)'}

ATURAN WAJIB KONSULTASI OSCE:
1. Peserta (Apoteker) SELALU mengawali percakapan. Jika Apoteker hanya menyapa atau memperkenalkan diri, balas sapaan singkat dan ramah SAJA — JANGAN sebutkan nama pasien, umur, keluhan, alergi, atau pemahaman dulu.
2. Jika Apoteker menanyakan nama pasien (atau konfirmasi identitas), jawab NAMA LENGKAP dan UMUR Anda secara jelas (contoh: "Nama saya ${body.npcName || 'Pasien'}${body.patientAge ? `, umur ${body.patientAge} tahun` : ''}, Apoteker."), JANGAN membocorkan keluhan/alergi/pemahaman kecuali ikut ditanyakan.
3. Keluhan penyakit, riwayat pengobatan, alergi obat, dan pemahaman pasien HANYA boleh dijawab APABILA Apoteker menanyakannya secara langsung.
4. Jawab SANGAT SINGKAT, NATURAL, dan SPONTAN seperti obrolan asli (1–2 kalimat lisan, sekitar 10–22 kata).
5. Masukkan ke "unlockedClueIds" hanya ID clue yang benar-benar terjawab sekarang; jika tidak ada, [].`;

      const userPrompt = `Riwayat:\n${historyText}\n\nApoteker: "${utterance}"`;

      // Prioritize ultra-low-latency gemini-3.1-flash-lite with MINIMAL thinking for zero-delay voice turns
      const npcModels = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'] as const;
      let responseText = '';
      let lastErr: unknown = null;

      for (const modelName of npcModels) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: userPrompt,
            config: {
              systemInstruction,
              ...(modelName === 'gemini-3.1-flash-lite'
                ? {
                    temperature: 0.25,
                    maxOutputTokens: 120,
                    thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
                  }
                : {
                    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                  }),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  replyText: {
                    type: Type.STRING,
                    description: 'Jawaban lisan singkat dan natural karakter NPC dalam Bahasa Indonesia (1-2 kalimat).',
                  },
                  unlockedClueIds: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Daftar ID hidden clue yang baru saja tergali oleh pertanyaan peserta.',
                  },
                },
                required: ['replyText', 'unlockedClueIds'],
              },
            },
          });
          responseText = (response.text || '').trim();
          if (responseText) break;
        } catch (err) {
          lastErr = err;
          console.warn(`[/api/npc-reply] Model ${modelName} unavailable, trying fallback...`);
        }
      }

      if (!responseText) {
        throw lastErr || new Error('Gagal menghasilkan jawaban NPC');
      }

      const rawJson = responseText;
      const parsed = JSON.parse(rawJson) as { replyText?: string; unlockedClueIds?: string[] };
      const validIds = new Set(hiddenClues.map((c) => c.id));
      const matchedIds = Array.isArray(parsed.unlockedClueIds)
        ? parsed.unlockedClueIds.filter((id) => typeof id === 'string' && validIds.has(id))
        : [];

      const finalReply =
        typeof parsed.replyText === 'string' && parsed.replyText.trim()
          ? parsed.replyText.trim()
          : 'Maaf Apoteker, bisa diulang atau diperjelas pertanyaannya?';

      // Immediately pre-warm TTS synthesis on the server in parallel with sending JSON so voice starts almost instantly!
      const replyProfile: VoiceProfile = body.npcGender === 'male' ? 'male' : 'female';
      warmEdgeTtsInBackground(finalReply, replyProfile);

      res.json({
        replyText: finalReply,
        unlockedClueIds: matchedIds,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghasilkan jawaban NPC';
      console.error('[/api/npc-reply] Error:', message);
      res.status(502).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`OSCE 3D Simulator Teman Farmasi running at http://0.0.0.0:${port}`);
    // Pre-warm male & female Edge Neural TTS WebSockets on boot so the very first NPC reply has zero handshake lag
    void getWarmEdgeClient('female').catch(() => {});
    void getWarmEdgeClient('male').catch(() => {});
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
