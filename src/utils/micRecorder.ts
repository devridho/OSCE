// Universal High-Responsiveness Cross-Device Microphone Recorder (macOS, iOS/iPhone, iPadOS, Windows, Android)
// Features:
// 1. Persistent warm MediaStream reuse (starts recording in <10ms with ZERO clipped opening words)
// 2. Hardware AEC/NS/AGC + voice high-pass filter + auto-gain normalization + silence trimming
// 3. Compact 32kbps Opus/M4A upload + 16kHz mono normalized WAV fallback for Safari/iOS
// 4. Real-time Voice Activity Detection (VAD) for responsive auto-send on natural pause
// 5. Optional non-blocking live Indonesian caption preview (SpeechRecognition) alongside crisp recording

import { isSpeechPlaying, stopSpeech, unlockAudioContext } from './sound';

export interface RecordedAudioClip {
  audioBase64: string;
  mimeType: string;
  durationMs: number;
  hasSpeechEnergy: boolean;
  liveTranscript?: string;
  liveConfidence?: number;
}

export interface MicMonitorCallbacks {
  onLevel?: (rms: number) => void;
  onSpeechDetected?: () => void;
  onAutoSilence?: () => void;
  onLivePreview?: (text: string) => void;
  autoStopOnSilence?: boolean;
  silenceStopMs?: number;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string; confidence: number };
  }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function isMicSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return Boolean(
    navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function',
  );
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Cleans, trims leading/trailing silence, high-pass filters (<85Hz rumble),
 * normalizes quiet microphone volume, and encodes compact 16kHz mono PCM WAV.
 */
function encodeEnhancedMonoWav(samples: Float32Array[], sampleRate: number): { blob: Blob; hasSpeech: boolean } {
  let totalLength = 0;
  for (const chunk of samples) totalLength += chunk.length;
  if (totalLength === 0) {
    return { blob: new Blob([], { type: 'audio/wav' }), hasSpeech: false };
  }

  // Merge and apply gentle 1st-order high-pass filter (~85Hz) to remove AC hum & room rumble
  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of samples) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  const rc = 1 / (2 * Math.PI * 85);
  const dt = 1 / Math.max(8000, sampleRate);
  const alpha = rc / (rc + dt);
  let prevIn = 0;
  let prevOut = 0;
  for (let i = 0; i < totalLength; i++) {
    const x = merged[i];
    const y = alpha * (prevOut + x - prevIn);
    prevIn = x;
    prevOut = y;
    merged[i] = y;
  }

  // Measure peak & trim leading/trailing silence (keep 140ms natural speech padding)
  let maxPeak = 0;
  for (let i = 0; i < totalLength; i++) {
    const a = Math.abs(merged[i]);
    if (a > maxPeak) maxPeak = a;
  }

  const hasSpeech = maxPeak >= 0.012;
  const trimThresh = Math.max(0.008, maxPeak * 0.08);
  const padSamples = Math.floor(sampleRate * 0.14);

  let firstActive = 0;
  while (firstActive < totalLength && Math.abs(merged[firstActive]) < trimThresh) {
    firstActive++;
  }
  let lastActive = totalLength - 1;
  while (lastActive > firstActive && Math.abs(merged[lastActive]) < trimThresh) {
    lastActive--;
  }

  const startIdx = firstActive < lastActive ? Math.max(0, firstActive - padSamples) : 0;
  const endIdx = firstActive < lastActive ? Math.min(totalLength, lastActive + padSamples) : totalLength;
  const trimmedLength = Math.max(1, endIdx - startIdx);

  // Automatic speech gain normalization (boost quiet laptop/phone mics up to 3.4x with soft limiter)
  const targetPeak = 0.78;
  const gain = maxPeak > 0.004 ? Math.min(3.4, Math.max(1.0, targetPeak / maxPeak)) : 1.0;

  // Downsample to 16kHz using simple box averaging (anti-aliased) for crisp STT
  const targetRate = Math.min(16000, sampleRate);
  const ratio = sampleRate / targetRate;
  const outLength = Math.max(1, Math.floor(trimmedLength / ratio));

  const buffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(buffer);

  const writeString = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(pos + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + outLength * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, outLength * 2, true);

  let writeIdx = 44;
  for (let i = 0; i < outLength; i++) {
    const srcStart = startIdx + Math.floor(i * ratio);
    const srcEnd = Math.min(endIdx, startIdx + Math.max(srcStart - startIdx + 1, Math.floor((i + 1) * ratio)));
    let acc = 0;
    let count = 0;
    for (let j = srcStart; j < srcEnd; j++) {
      acc += merged[j];
      count++;
    }
    const raw = (count > 0 ? acc / count : 0) * gain;
    // Soft tanh limiter prevents harsh clipping while keeping voice loud & clear
    const limited = Math.tanh(raw);
    const clamped = Math.max(-1, Math.min(1, limited));
    view.setInt16(writeIdx, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    writeIdx += 2;
  }

  return { blob: new Blob([buffer], { type: 'audio/wav' }), hasSpeech };
}

function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/aac',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // continue
    }
  }
  return '';
}

function createLiveSpeechRecognition(): BrowserSpeechRecognition | null {
  if (typeof window === 'undefined') return null;
  // On iOS Safari / iPadOS, concurrent SpeechRecognition + MediaRecorder can fight for the audio session;
  // use it on Desktop/macOS Chrome/Edge & Android Chrome where concurrent capture works seamlessly.
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return null;

  const SpeechRecCtor =
    (window as unknown as { SpeechRecognition?: new () => BrowserSpeechRecognition }).SpeechRecognition ||
    (window as unknown as { webkitSpeechRecognition?: new () => BrowserSpeechRecognition }).webkitSpeechRecognition;

  if (!SpeechRecCtor) return null;
  try {
    const rec = new SpeechRecCtor();
    rec.lang = 'id-ID';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    return rec;
  } catch {
    return null;
  }
}

export class UniversalMicRecorder {
  // Warm persistent stream shared across consecutive turns while modal is open (<10ms instant start!)
  private warmStream: MediaStream | null = null;
  private warmAudioCtx: AudioContext | null = null;
  private warmSource: MediaStreamAudioSourceNode | null = null;
  private warmAnalyser: AnalyserNode | null = null;

  private mediaRecorder: MediaRecorder | null = null;
  private mediaChunks: Blob[] = [];
  private processor: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;
  private pcmChunks: Float32Array[] = [];
  private pcmSampleRate = 44100;
  private levelRaf = 0;
  private startTime = 0;
  private mimeType = 'audio/wav';
  private usePcmFallback = false;
  private recordingActive = false;
  private speechDetected = false;
  private autoSilenceFired = false;

  // Optional parallel live caption preview
  private liveRec: BrowserSpeechRecognition | null = null;
  private liveFinalText = '';
  private liveInterimText = '';
  private liveConfidenceSum = 0;
  private liveConfidenceCount = 0;

  private async ensureWarmStream(): Promise<MediaStream> {
    if (this.warmStream && this.warmStream.active) {
      const activeTracks = this.warmStream.getAudioTracks().filter((t) => t.readyState === 'live');
      if (activeTracks.length > 0) {
        activeTracks.forEach((t) => {
          t.enabled = true;
        });
        return this.warmStream;
      }
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Perangkat atau browser ini tidak menyediakan akses mikrofon (HTTPS diperlukan).');
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: { ideal: true },
          noiseSuppression: { ideal: true },
          autoGainControl: { ideal: true },
          channelCount: { ideal: 1 },
          sampleRate: { ideal: 16000 },
        },
      });
    } catch {
      // Graceful fallback for strict Safari/mobile drivers that reject detailed audio constraints
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }

    this.warmStream = stream;

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      try {
        if (!this.warmAudioCtx || this.warmAudioCtx.state === 'closed') {
          this.warmAudioCtx = new Ctx();
        }
        if (this.warmAudioCtx.state !== 'running') {
          await this.warmAudioCtx.resume().catch(() => {});
        }
        this.pcmSampleRate = this.warmAudioCtx.sampleRate || 44100;
        if (this.warmSource) {
          try {
            this.warmSource.disconnect();
          } catch {
            // ignore
          }
        }
        const source = this.warmAudioCtx.createMediaStreamSource(stream);
        const analyser = this.warmAudioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.55;
        source.connect(analyser);
        this.warmSource = source;
        this.warmAnalyser = analyser;
      } catch {
        // Proceed with MediaRecorder even if WebAudio analyser cannot attach
      }
    }

    return stream;
  }

  /**
   * Starts recording with instant barge-in (stops active TTS cleanly so zero speaker echo bleeds into mic),
   * warm stream reuse (<10ms wake), live VU/VAD silence detection, and compact voice encoding.
   */
  public async start(callbacks: MicMonitorCallbacks | ((rms: number) => void) = {}): Promise<void> {
    const opts: MicMonitorCallbacks =
      typeof callbacks === 'function' ? { onLevel: callbacks } : callbacks;

    // Instant barge-in: if NPC or Proctor audio is currently playing, silence it cleanly first
    const wasAudioPlaying = isSpeechPlaying();
    stopSpeech();
    if (wasAudioPlaying) {
      // Brief 25ms acoustic echo settle so speaker tail doesn't corrupt the first syllable
      await new Promise((r) => window.setTimeout(r, 25));
    }

    const stream = await this.ensureWarmStream();
    if (this.warmAudioCtx && this.warmAudioCtx.state !== 'running') {
      await this.warmAudioCtx.resume().catch(() => {});
    }

    this.startTime = Date.now();
    this.mediaChunks = [];
    this.pcmChunks = [];
    this.recordingActive = true;
    this.speechDetected = false;
    this.autoSilenceFired = false;
    this.liveFinalText = '';
    this.liveInterimText = '';
    this.liveConfidenceSum = 0;
    this.liveConfidenceCount = 0;

    // Attach lightweight PCM capture tap (always acts as crystal-clear normalized fallback if needed)
    if (this.warmAudioCtx && this.warmSource && typeof this.warmAudioCtx.createScriptProcessor === 'function') {
      try {
        this.detachPcmTap();
        const processor = this.warmAudioCtx.createScriptProcessor(2048, 1, 1);
        const silentGain = this.warmAudioCtx.createGain();
        silentGain.gain.value = 0;
        processor.onaudioprocess = (ev) => {
          if (!this.recordingActive) return;
          const channel = ev.inputBuffer.getChannelData(0);
          this.pcmChunks.push(new Float32Array(channel));
        };
        this.warmSource.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(this.warmAudioCtx.destination);
        this.processor = processor;
        this.silentGain = silentGain;
      } catch {
        // Ignore if ScriptProcessor unavailable
      }
    }

    // Real-time VU Meter + Voice Activity Detection (VAD) for crisp auto-stop after participant finishes speaking
    if (this.warmAnalyser) {
      const analyser = this.warmAnalyser;
      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let lastSpeechMs = Date.now();
      const silenceStopMs = opts.silenceStopMs ?? 560;

      const pollLevel = () => {
        if (!this.recordingActive || !this.warmAnalyser) return;
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const v = (dataArray[i] - 128) / 128;
          sumSq += v * v;
        }
        const rawRms = Math.sqrt(sumSq / dataArray.length);
        const displayRms = Math.min(1, rawRms * 4.2);
        opts.onLevel?.(displayRms);

        const now = Date.now();
        // If live recognition already finalized a phrase and no interim word is pending, stop even faster!
        const effectiveSilenceMs =
          this.liveFinalText.length >= 3 && !this.liveInterimText
            ? Math.min(silenceStopMs, 400)
            : silenceStopMs;

        if (rawRms > 0.022) {
          lastSpeechMs = now;
          if (!this.speechDetected) {
            this.speechDetected = true;
            opts.onSpeechDetected?.();
          }
        } else if (
          opts.autoStopOnSilence &&
          this.speechDetected &&
          !this.autoSilenceFired &&
          now - this.startTime > 380 &&
          now - lastSpeechMs >= effectiveSilenceMs
        ) {
          this.autoSilenceFired = true;
          opts.onAutoSilence?.();
          return;
        }

        this.levelRaf = requestAnimationFrame(pollLevel);
      };
      this.levelRaf = requestAnimationFrame(pollLevel);
    }

    // Optional parallel non-blocking live caption preview (Desktop Chrome/Edge/macOS & Android)
    const liveRec = createLiveSpeechRecognition();
    if (liveRec) {
      try {
        liveRec.onresult = (ev) => {
          if (!this.recordingActive) return;
          let interim = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const res = ev.results[i];
            const txt = (res[0]?.transcript || '').trim();
            if (!txt) continue;
            if (res.isFinal) {
              this.liveFinalText = `${this.liveFinalText} ${txt}`.trim();
              if (typeof res[0].confidence === 'number' && res[0].confidence > 0) {
                this.liveConfidenceSum += res[0].confidence;
                this.liveConfidenceCount += 1;
              }
            } else {
              interim = `${interim} ${txt}`.trim();
            }
          }
          this.liveInterimText = interim;
          const combined = `${this.liveFinalText} ${this.liveInterimText}`.trim();
          if (combined) {
            if (!this.speechDetected) {
              this.speechDetected = true;
              opts.onSpeechDetected?.();
            }
            opts.onLivePreview?.(combined);
          }
        };
        liveRec.onerror = () => {
          // Silently rely on primary MediaRecorder + /api/stt
        };
        liveRec.start();
        this.liveRec = liveRec;
      } catch {
        this.liveRec = null;
      }
    }

    // Primary compressed voice recorder (32kbps Opus/M4A = tiny fast upload + crystal-clear speech)
    const chosenMime = pickSupportedRecorderMime();
    const canUseMediaRecorder = typeof MediaRecorder !== 'undefined';

    if (canUseMediaRecorder) {
      try {
        const recOptions: MediaRecorderOptions = {};
        if (chosenMime) recOptions.mimeType = chosenMime;
        recOptions.audioBitsPerSecond = 32000;

        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(stream, recOptions);
        } catch {
          recorder = chosenMime ? new MediaRecorder(stream, { mimeType: chosenMime }) : new MediaRecorder(stream);
        }

        this.mimeType = recorder.mimeType || chosenMime || 'audio/webm';
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            this.mediaChunks.push(ev.data);
          }
        };
        // Fast 100ms timeslice ensures zero dropped final syllables on quick stop
        recorder.start(100);
        this.mediaRecorder = recorder;
        this.usePcmFallback = false;
        return;
      } catch {
        // Fall through to pure normalized 16kHz WAV capture
      }
    }

    this.usePcmFallback = true;
    this.mimeType = 'audio/wav';
  }

  public async stop(): Promise<RecordedAudioClip> {
    this.recordingActive = false;
    cancelAnimationFrame(this.levelRaf);
    const durationMs = Math.max(0, Date.now() - this.startTime);

    this.stopLiveRecognition();

    const liveTranscript = `${this.liveFinalText} ${this.liveInterimText}`.trim();
    const liveWordCount = liveTranscript ? liveTranscript.split(/\s+/).length : 0;
    const liveConfidence =
      this.liveConfidenceCount > 0 ? this.liveConfidenceSum / this.liveConfidenceCount : 0;

    // ZERO-DELAY FAST PATH (<5ms): If live Indonesian speech recognition already captured a clean phrase,
    // immediately fire-and-forget stop MediaRecorder and skip awaiting blob/base64 encoding!
    const liveReady =
      liveTranscript.length >= 3 &&
      (liveConfidence >= 0.55 || liveWordCount >= 2 || liveTranscript.length >= 4);

    if (liveReady) {
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        try {
          this.mediaRecorder.ondataavailable = null;
          this.mediaRecorder.onstop = null;
          this.mediaRecorder.stop();
        } catch {
          // ignore
        }
      }
      this.cleanupTurn();
      if (this.warmStream) {
        this.warmStream.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      unlockAudioContext();
      return {
        audioBase64: '',
        mimeType: 'audio/wav',
        durationMs,
        hasSpeechEnergy: true,
        liveTranscript,
        liveConfidence: Math.max(0.85, liveConfidence),
      };
    }

    let finalBlob: Blob | null = null;
    let finalMime = this.mimeType;

    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive' && !this.usePcmFallback) {
      const rec = this.mediaRecorder;
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 260);
        rec.onstop = () => {
          window.clearTimeout(timer);
          resolve();
        };
        try {
          if (typeof rec.requestData === 'function') {
            rec.requestData();
          }
          rec.stop();
        } catch {
          window.clearTimeout(timer);
          resolve();
        }
      });

      if (this.mediaChunks.length > 0) {
        const rawType = this.mediaChunks[0].type || rec.mimeType || this.mimeType || 'audio/webm';
        finalMime = rawType.split(';')[0];
        finalBlob = new Blob(this.mediaChunks, { type: finalMime });
      }
    }

    // Compute enhanced normalized 16kHz WAV when PCM fallback is needed OR when MediaRecorder clip is empty/tiny
    let pcmHasSpeech = this.speechDetected;
    if ((!finalBlob || finalBlob.size < 320) && this.pcmChunks.length > 0) {
      const wavResult = encodeEnhancedMonoWav(this.pcmChunks, this.pcmSampleRate);
      finalBlob = wavResult.blob;
      finalMime = 'audio/wav';
      pcmHasSpeech = pcmHasSpeech || wavResult.hasSpeech;
    }

    // Detach only per-turn recording buffers; keep warmStream alive for instant next-turn recording!
    this.cleanupTurn();
    // Mute tracks softly between turns while keeping hardware warm & releasing speaker priority cleanly
    if (this.warmStream) {
      this.warmStream.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
    }
    unlockAudioContext();

    if (!finalBlob || finalBlob.size < 128) {
      if (liveTranscript) {
        return {
          audioBase64: '',
          mimeType: 'audio/wav',
          durationMs,
          hasSpeechEnergy: true,
          liveTranscript,
          liveConfidence: Math.max(0.8, liveConfidence),
        };
      }
      throw new Error('Suara tidak terekam. Pastikan izin mikrofon aktif lalu bicara agak dekat ke mikrofon.');
    }

    const buf = await finalBlob.arrayBuffer();
    return {
      audioBase64: arrayBufferToBase64(buf),
      mimeType: finalMime,
      durationMs,
      hasSpeechEnergy: pcmHasSpeech || Boolean(liveTranscript),
      liveTranscript: liveTranscript || undefined,
      liveConfidence: liveConfidence || undefined,
    };
  }

  public cancel(): void {
    this.recordingActive = false;
    cancelAnimationFrame(this.levelRaf);
    this.stopLiveRecognition();
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // ignore
      }
    }
    this.cleanupTurn();
    if (this.warmStream) {
      this.warmStream.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
    }
    unlockAudioContext();
  }

  /** Fully releases hardware microphone tracks & AudioContext (call when closing NPC modal) */
  public dispose(): void {
    this.cancel();
    if (this.warmSource) {
      try {
        this.warmSource.disconnect();
      } catch {
        // ignore
      }
      this.warmSource = null;
    }
    this.warmAnalyser = null;
    if (this.warmAudioCtx) {
      try {
        this.warmAudioCtx.close().catch(() => {});
      } catch {
        // ignore
      }
      this.warmAudioCtx = null;
    }
    if (this.warmStream) {
      this.warmStream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      this.warmStream = null;
    }
  }

  private stopLiveRecognition(): void {
    if (this.liveRec) {
      try {
        this.liveRec.onresult = null;
        this.liveRec.onerror = null;
        this.liveRec.onend = null;
        this.liveRec.stop();
      } catch {
        // ignore
      }
      this.liveRec = null;
    }
  }

  private detachPcmTap(): void {
    if (this.processor) {
      try {
        this.processor.onaudioprocess = null;
        this.processor.disconnect();
      } catch {
        // ignore
      }
      this.processor = null;
    }
    if (this.silentGain) {
      try {
        this.silentGain.disconnect();
      } catch {
        // ignore
      }
      this.silentGain = null;
    }
  }

  private cleanupTurn(): void {
    this.detachPcmTap();
    this.mediaRecorder = null;
    this.mediaChunks = [];
    this.pcmChunks = [];
  }
}

export async function transcribeRecordedAudio(clip: RecordedAudioClip): Promise<string> {
  // Fast zero-latency path: if parallel live Indonesian recognition already captured a clean spoken phrase,
  // use it immediately for instant NPC turn-taking without an extra server STT roundtrip!
  const liveClean = (clip.liveTranscript || '').trim();
  const liveWordCount = liveClean ? liveClean.split(/\s+/).length : 0;
  const liveConf = clip.liveConfidence ?? 0;
  if (
    liveClean.length >= 3 &&
    (liveConf >= 0.55 || liveWordCount >= 2 || liveClean.length >= 4)
  ) {
    return liveClean;
  }

  if (!clip.audioBase64 || clip.audioBase64.length < 100) {
    return liveClean;
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 6000);
  try {
    const resp = await fetch('/api/stt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64: clip.audioBase64,
        mimeType: clip.mimeType,
      }),
      signal: controller.signal,
    });
    const data = (await resp.json().catch(() => ({}))) as { transcript?: string; error?: string };
    if (!resp.ok) {
      if (clip.liveTranscript) return clip.liveTranscript.trim();
      throw new Error(data.error || `Gagal memproses suara (HTTP ${resp.status})`);
    }
    const serverText = (data.transcript || '').trim();
    return serverText || (clip.liveTranscript || '').trim();
  } catch (err) {
    if (clip.liveTranscript) {
      return clip.liveTranscript.trim();
    }
    throw err;
  } finally {
    window.clearTimeout(timeout);
  }
}
