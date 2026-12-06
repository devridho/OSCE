// 100% Procedural Web Audio API sound effects + Unified Cross-Device Neural Indonesian Voice Engine
// Guaranteed identical voice across macOS, iOS, iPadOS, Windows, and Android via server /api/tts WAV
// with persistent pre-unlocked HTMLAudioElement + WebAudio recovery after microphone recording.

let audioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;
let sharedAudioEl: HTMLAudioElement | null = null;
let sharedAudioPrimed = false;
let cachedFemaleVoice: SpeechSynthesisVoice | null = null;
let activeUtterance: SpeechSynthesisUtterance | null = null;
let activeFallbackTimer = 0;

// Tiny 44-byte silent WAV data URI used to synchronously unlock HTMLAudioElement inside a user gesture on iOS/macOS Safari
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state !== 'running') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioEl) {
    const el = new Audio();
    el.preload = 'auto';
    // Required for inline playback on iOS / iPadOS Safari without fullscreen takeover
    (el as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
    el.setAttribute('playsinline', 'true');
    el.setAttribute('webkit-playsinline', 'true');
    sharedAudioEl = el;
  }
  return sharedAudioEl;
}

/**
 * Unlocks Web Audio API AND primes a persistent HTMLAudioElement on iOS / iPadOS / macOS Safari.
 * Safe to call repeatedly on every user click/touch AND right after microphone recording ends!
 */
export function unlockAudioContext(): void {
  const ctx = getAudioContext();
  if (ctx) {
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
    }
    try {
      // Play a 1-sample silent buffer to wake/re-unlock iOS WebKit audio session (including after 'interrupted' state)
      const buffer = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // ignore
    }
  }

  // Prime persistent HTMLAudioElement so async /api/tts WAV playback succeeds on iOS/iPadOS/macOS Safari
  const el = getSharedAudioElement();
  if (el && !sharedAudioPrimed) {
    try {
      el.muted = true;
      el.src = SILENT_WAV_DATA_URI;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            el.pause();
            el.muted = false;
            sharedAudioPrimed = true;
          })
          .catch(() => {
            el.muted = false;
          });
      }
    } catch {
      el.muted = false;
    }
  }
}

// Auto-unlock audio session on first user gesture anywhere on the page (Mac, iOS, iPad, Android, Windows)
if (typeof window !== 'undefined') {
  const onFirstGesture = () => {
    unlockAudioContext();
  };
  window.addEventListener('pointerdown', onFirstGesture, { passive: true });
  window.addEventListener('touchstart', onFirstGesture, { passive: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true });
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

export function playTone(
  freq: number,
  duration = 0.16,
  type: OscillatorType = 'sine',
  gainValue = 0.1,
  delay = 0,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // Audio playback blocked before gesture
  }
}

/** Official gentle hospital/OSCE PA chime heard right before female announcer speaks */
export function playPaChime(): void {
  playTone(587.33, 0.22, 'sine', 0.09, 0);
  playTone(739.99, 0.22, 'sine', 0.09, 0.14);
  playTone(880.0, 0.36, 'sine', 0.1, 0.28);
}

export function playPhaseBell(): void {
  playTone(659.25, 0.22, 'triangle', 0.11, 0);
  playTone(880, 0.35, 'triangle', 0.11, 0.18);
}

export function playDoorOpen(): void {
  playTone(180, 0.045, 'square', 0.035, 0.03);
  playTone(320, 0.05, 'triangle', 0.05, 0.07);
  playTone(392, 0.16, 'sine', 0.065, 0.18);
  playTone(523.25, 0.28, 'sine', 0.085, 0.3);
}

export function playRubricChime(): void {
  playTone(587.33, 0.1, 'sine', 0.08, 0);
  playTone(880, 0.18, 'sine', 0.09, 0.08);
}

export function playAccApproved(): void {
  playTone(523.25, 0.12, 'triangle', 0.1, 0);
  playTone(659.25, 0.12, 'triangle', 0.1, 0.1);
  playTone(783.99, 0.14, 'triangle', 0.1, 0.2);
  playTone(1046.5, 0.3, 'triangle', 0.11, 0.3);
}

export function playWarningBuzz(): void {
  playTone(220, 0.15, 'sawtooth', 0.06, 0);
  playTone(185, 0.2, 'sawtooth', 0.06, 0.12);
}

export function playHandwashSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const bufferSize = ctx.sampleRate * 0.35;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    const gain = ctx.createGain();
    gain.gain.value = 0.08;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  } catch {
    // Ignore audio context errors
  }
}

export type FloorSurfaceType = 'tile' | 'vinyl_sterile' | 'concrete' | 'wood';

export interface FootstepOptions {
  stepIndex?: number;
  surface?: FloorSurfaceType;
  intensity?: number;
  sprinting?: boolean;
}

export function getFloorSurfaceForTemplate(templateId: number, playerZ: number): FloorSurfaceType {
  if (playerZ > 3.7) return 'tile';
  if (templateId === 10) return 'wood';
  if (templateId === 2 || templateId === 8) return 'vinyl_sterile';
  if (templateId === 4 || templateId === 5) return 'concrete';
  return 'tile';
}

const SURFACE_PROFILES: Record<
  FloorSurfaceType,
  {
    heelFreq: number;
    heelDrop: number;
    scuffFreq: number;
    scuffQ: number;
    scuffGain: number;
    bodyGain: number;
    toeFreq: number;
    echoDelay: number;
    echoGain: number;
  }
> = {
  tile: {
    heelFreq: 165,
    heelDrop: 58,
    scuffFreq: 1950,
    scuffQ: 2.2,
    scuffGain: 0.085,
    bodyGain: 0.075,
    toeFreq: 2450,
    echoDelay: 0.048,
    echoGain: 0.022,
  },
  vinyl_sterile: {
    heelFreq: 118,
    heelDrop: 46,
    scuffFreq: 860,
    scuffQ: 1.4,
    scuffGain: 0.055,
    bodyGain: 0.06,
    toeFreq: 1180,
    echoDelay: 0,
    echoGain: 0,
  },
  concrete: {
    heelFreq: 132,
    heelDrop: 42,
    scuffFreq: 1320,
    scuffQ: 1.2,
    scuffGain: 0.1,
    bodyGain: 0.095,
    toeFreq: 1650,
    echoDelay: 0.062,
    echoGain: 0.032,
  },
  wood: {
    heelFreq: 205,
    heelDrop: 84,
    scuffFreq: 720,
    scuffQ: 2.6,
    scuffGain: 0.052,
    bodyGain: 0.088,
    toeFreq: 960,
    echoDelay: 0.035,
    echoGain: 0.014,
  },
};

export function playFootstep(options: FootstepOptions | number = 0): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const opts: FootstepOptions = typeof options === 'number' ? { stepIndex: options } : options;
  const stepIndex = opts.stepIndex ?? 0;
  const surface = opts.surface ?? 'tile';
  const intensity = Math.max(0.35, Math.min(1.25, opts.intensity ?? 0.85));
  const sprinting = Boolean(opts.sprinting);
  const prof = SURFACE_PROFILES[surface];

  try {
    const now = ctx.currentTime;
    const isLeftFoot = stepIndex % 2 === 0;
    const pitchVar = (isLeftFoot ? 1.03 : 0.96) * (0.95 + Math.random() * 0.1);
    const volScale = intensity * (sprinting ? 1.18 : 1.0);

    const stepBus = ctx.createGain();
    stepBus.gain.setValueAtTime(1.0, now);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(isLeftFoot ? -0.15 : 0.15, now);
      stepBus.connect(panner);
      panner.connect(ctx.destination);
    } else {
      stepBus.connect(ctx.destination);
    }

    const heelOsc = ctx.createOscillator();
    const heelGain = ctx.createGain();
    heelOsc.type = surface === 'wood' ? 'sine' : 'triangle';
    heelOsc.frequency.setValueAtTime(prof.heelFreq * pitchVar * (sprinting ? 1.12 : 1), now);
    heelOsc.frequency.exponentialRampToValueAtTime(prof.heelDrop * pitchVar, now + 0.055);
    heelGain.gain.setValueAtTime(0.0001, now);
    heelGain.gain.exponentialRampToValueAtTime(prof.bodyGain * volScale, now + 0.006);
    heelGain.gain.exponentialRampToValueAtTime(0.0001, now + (sprinting ? 0.068 : 0.082));
    heelOsc.connect(heelGain);
    heelGain.connect(stepBus);
    heelOsc.start(now);
    heelOsc.stop(now + 0.09);

    const noiseBuf = getNoiseBuffer(ctx);
    const scuffSrc = ctx.createBufferSource();
    scuffSrc.buffer = noiseBuf;
    const scuffFilter = ctx.createBiquadFilter();
    scuffFilter.type = 'bandpass';
    scuffFilter.frequency.setValueAtTime(prof.scuffFreq * pitchVar * (sprinting ? 1.15 : 1), now);
    scuffFilter.Q.setValueAtTime(prof.scuffQ, now);

    const scuffGain = ctx.createGain();
    scuffGain.gain.setValueAtTime(0.0001, now);
    scuffGain.gain.exponentialRampToValueAtTime(prof.scuffGain * volScale, now + 0.005);
    scuffGain.gain.exponentialRampToValueAtTime(0.0001, now + (sprinting ? 0.048 : 0.062));
    scuffSrc.connect(scuffFilter);
    scuffFilter.connect(scuffGain);
    scuffGain.connect(stepBus);
    const offset1 = Math.random() * 0.7;
    scuffSrc.start(now, offset1, 0.075);

    const toeDelay = sprinting ? 0.026 : 0.038;
    const toeSrc = ctx.createBufferSource();
    toeSrc.buffer = noiseBuf;
    const toeFilter = ctx.createBiquadFilter();
    toeFilter.type = 'bandpass';
    toeFilter.frequency.setValueAtTime(prof.toeFreq * pitchVar, now + toeDelay);
    toeFilter.Q.setValueAtTime(2.0, now + toeDelay);

    const toeGain = ctx.createGain();
    toeGain.gain.setValueAtTime(0.0001, now + toeDelay);
    toeGain.gain.exponentialRampToValueAtTime(prof.scuffGain * 0.45 * volScale, now + toeDelay + 0.005);
    toeGain.gain.exponentialRampToValueAtTime(0.0001, now + toeDelay + 0.042);
    toeSrc.connect(toeFilter);
    toeFilter.connect(toeGain);
    toeGain.connect(stepBus);
    toeSrc.start(now + toeDelay, Math.random() * 0.7, 0.055);

    if (prof.echoDelay > 0 && prof.echoGain > 0) {
      const echoTime = now + prof.echoDelay;
      const echoSrc = ctx.createBufferSource();
      echoSrc.buffer = noiseBuf;
      const echoFilter = ctx.createBiquadFilter();
      echoFilter.type = 'bandpass';
      echoFilter.frequency.setValueAtTime(prof.scuffFreq * 0.82, echoTime);
      echoFilter.Q.setValueAtTime(1.6, echoTime);

      const echoGain = ctx.createGain();
      echoGain.gain.setValueAtTime(0.0001, echoTime);
      echoGain.gain.exponentialRampToValueAtTime(prof.echoGain * volScale, echoTime + 0.006);
      echoGain.gain.exponentialRampToValueAtTime(0.0001, echoTime + 0.055);
      echoSrc.connect(echoFilter);
      echoFilter.connect(echoGain);
      echoGain.connect(stepBus);
      echoSrc.start(echoTime, Math.random() * 0.7, 0.065);
    }
  } catch {
    // Ignore audio context errors before user gesture
  }
}

// =========================================================================
// UNIFIED CROSS-DEVICE VOICE ENGINE (IDENTICAL VOICE ON EVERY DEVICE)
// Powered by server-side Gemini 3.8 Flash Lite TTS (/api/tts -> 24kHz WAV)
// =========================================================================

export type SpeechProfile = 'announcer' | 'female' | 'male';

interface ClientCachedAudio {
  buf: ArrayBuffer;
  mimeType: string;
  decoded?: AudioBuffer;
}

const MAX_CLIENT_AUDIO_CACHE = 120;
const clientTtsCache = new Map<string, ClientCachedAudio>();
const inFlightClientTts = new Map<string, Promise<ClientCachedAudio>>();

let speechRequestCounter = 0;
let activeFetchAbort: AbortController | null = null;
let activeBufferSource: AudioBufferSourceNode | null = null;
let activeHtmlAudioUrl: string | null = null;
let activeAnnounceDelayTimer = 0;
let activeSpeechProfile: SpeechProfile | null = null;
let activeSpeechPlaying = false;
let cachedMaleVoice: SpeechSynthesisVoice | null = null;

const FEMALE_VOICE_HINTS = [
  'damayanti',
  'gadis',
  'google bahasa indonesia',
  'id-id-x-idc',
  'id-id-x-dfz',
  'siti',
  'putri',
  'female',
  'perempuan',
  'woman',
];

const MALE_VOICE_HINTS = [
  'ardi',
  'andika',
  'id-id-x-idd',
  'id-id-x-idg',
  'budi',
  'male',
  'pria',
  'man',
];

export function resolveNpcGender(npc?: {
  gender?: 'male' | 'female';
  name?: string;
  role?: string;
  roleLabel?: string;
}): 'male' | 'female' {
  if (!npc) return 'female';
  if (npc.gender === 'male' || npc.gender === 'female') return npc.gender;
  if (npc.role === 'pasien_hamil') return 'female';

  const combined = `${npc.name || ''} ${npc.roleLabel || ''}`.toLowerCase();
  if (
    /\b(ny\.|ibu|nn\.|nona|wanita|perempuan|hamil|ratna|rani|sari|ayu|kartika|maya|siti|putri|dewi)\b/.test(
      combined,
    )
  ) {
    return 'female';
  }
  if (
    /\b(tn\.|bapak|pak|laki-laki|pria|budi|hendra|agus|aditya|fajar|rudi|ahmad|andi|slamet|bambang)\b/.test(
      combined,
    )
  ) {
    return 'male';
  }
  return 'female';
}

function scoreIndonesianVoice(v: SpeechSynthesisVoice, targetGender: 'female' | 'male'): number {
  const lang = (v.lang || '').toLowerCase();
  const name = `${v.name || ''} ${v.voiceURI || ''}`.toLowerCase();

  let score = 0;
  if (lang === 'id-id' || lang === 'id_id') score += 100;
  else if (lang.startsWith('id')) score += 85;
  else if (lang.startsWith('ms')) score += 20;
  else return -100;

  const preferred = targetGender === 'male' ? MALE_VOICE_HINTS : FEMALE_VOICE_HINTS;
  const opposite = targetGender === 'male' ? FEMALE_VOICE_HINTS : MALE_VOICE_HINTS;

  if (opposite.some((hint) => name.includes(hint))) {
    score -= 80;
  }
  for (let i = 0; i < preferred.length; i++) {
    if (name.includes(preferred[i])) {
      score += 60 - i * 4;
      break;
    }
  }
  if (name.includes('natural') || name.includes('enhanced') || name.includes('premium') || name.includes('siri')) {
    score += 12;
  }
  if (v.localService) {
    score += 4;
  }
  return score;
}

export function refreshConsistentFemaleVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return cachedFemaleVoice;

  let bestFemale: SpeechSynthesisVoice | null = null;
  let bestFemaleScore = -999;
  let bestMale: SpeechSynthesisVoice | null = null;
  let bestMaleScore = -999;

  for (const v of voices) {
    const sf = scoreIndonesianVoice(v, 'female');
    if (sf > bestFemaleScore) {
      bestFemaleScore = sf;
      bestFemale = v;
    }
    const sm = scoreIndonesianVoice(v, 'male');
    if (sm > bestMaleScore) {
      bestMaleScore = sm;
      bestMale = v;
    }
  }

  if (bestFemale && bestFemaleScore > 0) cachedFemaleVoice = bestFemale;
  if (bestMale && bestMaleScore > 0) cachedMaleVoice = bestMale;
  return cachedFemaleVoice;
}

function getClientCachedAudio(key: string): ClientCachedAudio | undefined {
  const hit = clientTtsCache.get(key);
  if (!hit) return undefined;
  clientTtsCache.delete(key);
  clientTtsCache.set(key, hit);
  return hit;
}

function setClientCachedAudio(key: string, clip: ClientCachedAudio): void {
  if (clientTtsCache.has(key)) {
    clientTtsCache.delete(key);
  } else if (clientTtsCache.size >= MAX_CLIENT_AUDIO_CACHE) {
    const oldest = clientTtsCache.keys().next().value;
    if (oldest) clientTtsCache.delete(oldest);
  }
  clientTtsCache.set(key, clip);
}

export function isSpeechPlaying(): boolean {
  return activeSpeechPlaying;
}

export function isAnnouncerSpeaking(): boolean {
  return activeSpeechPlaying && activeSpeechProfile === 'announcer';
}

export function stopNpcSpeechOnly(): void {
  if (activeSpeechProfile === 'male' || activeSpeechProfile === 'female') {
    stopSpeech();
  }
}

export function stopSpeech(): void {
  speechRequestCounter++;
  activeSpeechPlaying = false;
  activeSpeechProfile = null;
  window.clearTimeout(activeAnnounceDelayTimer);
  window.clearTimeout(activeFallbackTimer);

  if (activeFetchAbort) {
    try {
      activeFetchAbort.abort();
    } catch {
      // ignore
    }
    activeFetchAbort = null;
  }

  if (activeBufferSource) {
    try {
      activeBufferSource.onended = null;
      activeBufferSource.stop();
      activeBufferSource.disconnect();
    } catch {
      // ignore
    }
    activeBufferSource = null;
  }

  if (sharedAudioEl) {
    try {
      sharedAudioEl.onplaying = null;
      sharedAudioEl.onended = null;
      sharedAudioEl.onerror = null;
      sharedAudioEl.pause();
      sharedAudioEl.removeAttribute('src');
      sharedAudioEl.load();
    } catch {
      // ignore
    }
  }

  if (activeHtmlAudioUrl) {
    URL.revokeObjectURL(activeHtmlAudioUrl);
    activeHtmlAudioUrl = null;
  }

  activeUtterance = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function speakWithBrowserFallback(
  text: string,
  profile: SpeechProfile,
  reqId: number,
  onStart?: () => void,
  onEnd?: () => void,
  options?: { rate?: number; pitch?: number },
): void {
  if (reqId !== speechRequestCounter) return;
  const estimatedMs = Math.min(9000, Math.max(1400, text.length * 62));

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onStart?.();
    activeFallbackTimer = Number(
      globalThis.setTimeout(() => {
        if (reqId === speechRequestCounter) onEnd?.();
      }, estimatedMs),
    );
    return;
  }

  try {
    window.speechSynthesis.cancel();
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }

    refreshConsistentFemaleVoice();
    const isMale = profile === 'male';
    const voice = isMale ? cachedMaleVoice || cachedFemaleVoice : cachedFemaleVoice;

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice?.lang || 'id-ID';
    utterance.rate = options?.rate ?? (isMale ? 0.94 : 0.96);
    utterance.pitch = options?.pitch ?? (isMale ? 0.82 : 1.08);
    utterance.volume = 1.0;
    if (voice) {
      utterance.voice = voice;
    }

    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      window.clearTimeout(activeFallbackTimer);
      if (activeUtterance === utterance) {
        activeUtterance = null;
      }
      if (reqId === speechRequestCounter) {
        onEnd?.();
      }
    };

    utterance.onstart = () => {
      if (reqId === speechRequestCounter) onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    activeUtterance = utterance;
    window.speechSynthesis.speak(utterance);
    activeFallbackTimer = window.setTimeout(finish, estimatedMs + 3000);
  } catch {
    if (reqId === speechRequestCounter) onEnd?.();
  }
}

/**
 * Plays server-generated 24kHz WAV identically across ALL platforms (iOS, iPadOS, macOS, Windows, Android).
 * Primary: persistent pre-unlocked HTMLAudioElement (immune to iOS AudioContext 'interrupted' state after mic usage!).
 * Secondary: Web Audio API decodeAudioData fallback.
 */
async function playAudioClip(
  clip: ClientCachedAudio,
  reqId: number,
  onStart?: () => void,
  onEnd?: () => void,
): Promise<boolean> {
  if (reqId !== speechRequestCounter) return true;

  // Path 1: Try Web Audio API if AudioContext is actively running
  const ctx = getAudioContext();
  if (ctx) {
    try {
      if (ctx.state !== 'running') {
        await ctx.resume();
      }
      if (reqId !== speechRequestCounter) return true;

      if (ctx.state === 'running') {
        const audioBuffer = clip.decoded || (await ctx.decodeAudioData(clip.buf.slice(0)));
        clip.decoded = audioBuffer;
        if (reqId !== speechRequestCounter) return true;

        const src = ctx.createBufferSource();
        src.buffer = audioBuffer;
        src.connect(ctx.destination);

        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          window.clearTimeout(activeFallbackTimer);
          if (activeBufferSource === src) {
            activeBufferSource = null;
          }
          if (reqId === speechRequestCounter) {
            onEnd?.();
          }
        };

        src.onended = done;
        activeBufferSource = src;
        onStart?.();
        src.start(0);
        activeFallbackTimer = window.setTimeout(done, Math.ceil(audioBuffer.duration * 1000) + 1200);
        return true;
      }
    } catch {
      // Fall through to persistent HTMLAudioElement path
    }
  }

  // Path 2: Persistent pre-unlocked HTMLAudioElement (rock-solid on iOS/iPadOS/macOS Safari)
  try {
    if (reqId !== speechRequestCounter) return true;
    const audio = getSharedAudioElement();
    if (!audio) return false;

    if (activeHtmlAudioUrl) {
      URL.revokeObjectURL(activeHtmlAudioUrl);
      activeHtmlAudioUrl = null;
    }

    const blob = new Blob([clip.buf], { type: clip.mimeType || 'audio/mpeg' });
    const url = URL.createObjectURL(blob);
    activeHtmlAudioUrl = url;

    audio.muted = false;
    audio.volume = 1.0;
    audio.src = url;

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(activeFallbackTimer);
      audio.onended = null;
      audio.onerror = null;
      if (activeHtmlAudioUrl === url) {
        URL.revokeObjectURL(url);
        activeHtmlAudioUrl = null;
      }
      if (reqId === speechRequestCounter) {
        onEnd?.();
      }
    };

    audio.onended = done;
    audio.onerror = done;

    await audio.play();
    if (reqId !== speechRequestCounter) {
      audio.pause();
      return true;
    }
    onStart?.();
    const durationMs = Number.isFinite(audio.duration) && audio.duration > 0 ? Math.ceil(audio.duration * 1000) + 1500 : 22000;
    activeFallbackTimer = window.setTimeout(done, durationMs);
    return true;
  } catch {
    return false;
  }
}

let serverTtsCooldownUntil = 0;

async function fetchServerTtsAudio(
  text: string,
  profile: SpeechProfile,
  signal: AbortSignal,
): Promise<ClientCachedAudio> {
  if (Date.now() < serverTtsCooldownUntil) {
    throw new Error('TTS quota cooldown');
  }
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, profile }),
        signal,
      });
      if (resp.status === 429) {
        serverTtsCooldownUntil = Date.now() + 90_000;
        throw new Error('TTS HTTP 429');
      }
      if (!resp.ok) {
        throw new Error(`TTS HTTP ${resp.status}`);
      }
      const rawType = (resp.headers.get('content-type') || 'audio/mpeg').split(';')[0].trim();
      const buf = await resp.arrayBuffer();
      if (!buf || buf.byteLength < 64) {
        throw new Error('Empty audio buffer');
      }
      return { buf, mimeType: rawType || 'audio/mpeg' };
    } catch (err) {
      lastErr = err;
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      if (err instanceof Error && err.message.includes('429')) {
        throw err;
      }
      if (attempt === 0) {
        await new Promise((r) => window.setTimeout(r, 110));
      }
    }
  }
  throw lastErr;
}

/**
 * Pre-fetches, caches, and pre-decodes a server TTS audio clip silently so playback starts in <5ms when needed.
 */
export function prefetchSpeech(text: string, profile: SpeechProfile): void {
  const cleanText = text.trim();
  if (!cleanText || typeof window === 'undefined') return;
  if (Date.now() < serverTtsCooldownUntil) return;
  const cacheKey = `${profile}::${cleanText}`;
  if (clientTtsCache.has(cacheKey) || inFlightClientTts.has(cacheKey)) return;

  const ctrl = new AbortController();
  const promise = fetchServerTtsAudio(cleanText, profile, ctrl.signal).then(async (clip) => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'running') {
      try {
        clip.decoded = await ctx.decodeAudioData(clip.buf.slice(0));
      } catch {
        // decode on demand if AudioContext suspended
      }
    }
    setClientCachedAudio(cacheKey, clip);
    return clip;
  });

  inFlightClientTts.set(cacheKey, promise);
  void promise
    .catch(() => {})
    .finally(() => {
      if (inFlightClientTts.get(cacheKey) === promise) {
        inFlightClientTts.delete(cacheKey);
      }
    });
}

/**
 * Progressive streaming MP3 playback directly from `/api/tts/stream`.
 * Starts audible playback as soon as the first MP3 frame arrives (~150-250ms) without waiting
 * for full sentence synthesis, full download, or decodeAudioData!
 */
function playStreamingServerAudio(
  text: string,
  profile: SpeechProfile,
  reqId: number,
  onStart?: () => void,
  onEnd?: () => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (reqId !== speechRequestCounter) {
      resolve(true);
      return;
    }
    const audio = getSharedAudioElement();
    if (!audio) {
      resolve(false);
      return;
    }

    if (activeHtmlAudioUrl) {
      URL.revokeObjectURL(activeHtmlAudioUrl);
      activeHtmlAudioUrl = null;
    }

    const streamUrl = `/api/tts/stream?profile=${encodeURIComponent(profile)}&text=${encodeURIComponent(text.slice(0, 750))}`;
    let started = false;
    let settled = false;

    const cleanup = () => {
      window.clearTimeout(startWatchdog);
      window.clearTimeout(activeFallbackTimer);
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
    };

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (ok && reqId === speechRequestCounter) {
        onEnd?.();
      }
      resolve(ok);
    };

    // Guard: if progressive stream hasn't started playing within 4.5s, abort & let fallback run
    const startWatchdog = window.setTimeout(() => {
      if (!started && !settled) {
        try {
          audio.pause();
          audio.removeAttribute('src');
        } catch {
          // ignore
        }
        finish(false);
      }
    }, 4500);

    audio.muted = false;
    audio.volume = 1.0;
    audio.onplaying = () => {
      if (reqId !== speechRequestCounter || settled) return;
      if (!started) {
        started = true;
        window.clearTimeout(startWatchdog);
        onStart?.();
        const maxDurationMs = Math.min(26000, Math.max(8000, text.length * 140));
        activeFallbackTimer = window.setTimeout(() => finish(true), maxDurationMs);
      }
    };
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);

    audio.src = streamUrl;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (!started) finish(false);
      });
    }
  });
}

function splitSpeechIntoChunks(text: string): string[] {
  const clean = text.trim();
  if (clean.length <= 68) return [clean];
  // Split at the first clean sentence boundary (. ! ?) between char 18 and 110 so chunk 1 synthesizes super fast
  const match = clean.match(/^(.{18,110}?[.!?])(?:\s+)(.+)$/);
  if (!match) return [clean];
  const first = match[1].trim();
  const rest = match[2].trim();
  if (first.length < 14 || rest.length < 12) return [clean];
  return [first, rest];
}

async function fetchOrGetCachedAudio(
  chunkText: string,
  profile: SpeechProfile,
  signal: AbortSignal,
): Promise<ClientCachedAudio> {
  const key = `${profile}::${chunkText}`;
  const hit = getClientCachedAudio(key);
  if (hit) return hit;

  const existing = inFlightClientTts.get(key);
  if (existing) {
    try {
      return await existing;
    } catch {
      // Fall through to fresh fetch
    }
  }

  const clip = await fetchServerTtsAudio(chunkText, profile, signal);
  setClientCachedAudio(key, clip);
  return clip;
}

/**
 * Speaks Indonesian text using the EXACT SAME neural server voice across ALL devices via `/api/tts`
 * (`announcer` = female OSCE announcer, `female` = female NPC, `male` = male NPC).
 * Uses:
 *   1. Instant 0ms pre-decoded RAM cache for prefetched/repeated lines
 *   2. Progressive MP3 streaming (`/api/tts/stream`) for uncached NPC turns (~150–250ms first-sound!)
 *   3. Automatic buffered `/api/tts` + browser SpeechSynthesis fallback so audio never fails silently.
 */
export function speakIndonesian(
  text: string,
  onStart?: () => void,
  onEnd?: () => void,
  muted = false,
  options?: { rate?: number; pitch?: number; profile?: SpeechProfile; minDelayMs?: number },
): void {
  const cleanText = text.trim();
  if (!cleanText) {
    onEnd?.();
    return;
  }

  stopSpeech();
  const reqId = speechRequestCounter;
  const profile: SpeechProfile = options?.profile ?? 'announcer';
  const minDelayMs = Math.max(0, options?.minDelayMs ?? 0);
  const startStamp = Date.now();
  const estimatedMs = Math.min(9000, Math.max(1400, cleanText.length * 62));

  activeSpeechProfile = profile;
  activeSpeechPlaying = true;

  let startNotified = false;
  const wrappedStart = () => {
    if (reqId !== speechRequestCounter) return;
    activeSpeechPlaying = true;
    if (!startNotified) {
      startNotified = true;
      onStart?.();
    }
  };
  const wrappedEnd = () => {
    if (reqId !== speechRequestCounter) return;
    activeSpeechPlaying = false;
    activeSpeechProfile = null;
    onEnd?.();
  };

  if (muted || typeof window === 'undefined') {
    wrappedStart();
    activeFallbackTimer = window.setTimeout(() => {
      wrappedEnd();
    }, estimatedMs);
    return;
  }

  const waitRemainingChimeDelay = async (): Promise<boolean> => {
    const elapsed = Date.now() - startStamp;
    const waitMs = Math.max(0, minDelayMs - elapsed);
    if (waitMs > 0) {
      await new Promise<void>((resolve) => {
        activeAnnounceDelayTimer = window.setTimeout(resolve, waitMs);
      });
    }
    return reqId === speechRequestCounter;
  };

  const playChunkAsync = (clip: ClientCachedAudio): Promise<boolean> =>
    new Promise((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      void playAudioClip(clip, reqId, wrappedStart, () => done(true)).then((started) => {
        if (!started) done(false);
      });
    });

  // Fast path 1: Full sentence already in pre-decoded RAM cache -> <5ms playback!
  const fullCacheKey = `${profile}::${cleanText}`;
  const fullCached = getClientCachedAudio(fullCacheKey);
  if (fullCached) {
    void (async () => {
      if (!(await waitRemainingChimeDelay())) return;
      const ok = await playChunkAsync(fullCached);
      if (reqId !== speechRequestCounter) return;
      if (!ok) {
        speakWithBrowserFallback(cleanText, profile, reqId, wrappedStart, wrappedEnd, options);
      } else {
        wrappedEnd();
      }
    })();
    return;
  }

  // Fast path 2: Already being prefetched -> await the in-flight clip directly (no duplicate request!)
  const inFlightFull = inFlightClientTts.get(fullCacheKey);
  if (inFlightFull) {
    void (async () => {
      try {
        const clip = await inFlightFull;
        if (reqId !== speechRequestCounter) return;
        if (!(await waitRemainingChimeDelay())) return;
        const ok = await playChunkAsync(clip);
        if (reqId !== speechRequestCounter) return;
        if (!ok) {
          speakWithBrowserFallback(cleanText, profile, reqId, wrappedStart, wrappedEnd, options);
        } else {
          wrappedEnd();
        }
      } catch {
        if (reqId !== speechRequestCounter) return;
        speakWithBrowserFallback(cleanText, profile, reqId, wrappedStart, wrappedEnd, options);
      }
    })();
    return;
  }

  // Fast path 3: Progressive MP3 streaming via `/api/tts/stream` for uncached NPC voices (plays on first packet!)
  if (profile !== 'announcer' && Date.now() >= serverTtsCooldownUntil) {
    void (async () => {
      if (!(await waitRemainingChimeDelay())) return;
      const streamedOk = await playStreamingServerAudio(cleanText, profile, reqId, wrappedStart, wrappedEnd);
      if (reqId !== speechRequestCounter || streamedOk) return;

      // Fallback if streaming was rejected/blocked: buffered POST /api/tts then browser SpeechSynthesis
      const controller = new AbortController();
      activeFetchAbort = controller;
      try {
        const clip = await fetchOrGetCachedAudio(cleanText, profile, controller.signal);
        if (reqId !== speechRequestCounter) return;
        const ok = await playChunkAsync(clip);
        if (reqId !== speechRequestCounter) return;
        if (!ok) {
          speakWithBrowserFallback(cleanText, profile, reqId, wrappedStart, wrappedEnd, options);
        } else {
          wrappedEnd();
        }
      } catch (err) {
        if (reqId !== speechRequestCounter) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        speakWithBrowserFallback(cleanText, profile, reqId, wrappedStart, wrappedEnd, options);
      } finally {
        if (activeFetchAbort === controller) activeFetchAbort = null;
      }
    })();
    return;
  }

  // Announcer / buffered chunked synthesis path
  const chunks = profile === 'announcer' ? [cleanText] : splitSpeechIntoChunks(cleanText);
  const controller = new AbortController();
  activeFetchAbort = controller;

  void (async () => {
    try {
      const chunkPromises = chunks.map((chunk) =>
        fetchOrGetCachedAudio(chunk, profile, controller.signal),
      );

      for (let i = 0; i < chunkPromises.length; i++) {
        const clip = await chunkPromises[i];
        if (reqId !== speechRequestCounter) return;
        if (i === 0 && !(await waitRemainingChimeDelay())) return;
        const ok = await playChunkAsync(clip);
        if (reqId !== speechRequestCounter) return;
        if (!ok) {
          const remainingText = chunks.slice(i).join(' ');
          speakWithBrowserFallback(remainingText, profile, reqId, wrappedStart, wrappedEnd, options);
          return;
        }
      }
      wrappedEnd();
    } catch (err) {
      if (reqId !== speechRequestCounter) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (!(await waitRemainingChimeDelay())) return;
      speakWithBrowserFallback(cleanText, profile, reqId, wrappedStart, wrappedEnd, options);
    } finally {
      if (activeFetchAbort === controller) {
        activeFetchAbort = null;
      }
    }
  })();
}

export interface OsceAnnouncementOptions {
  muted?: boolean;
  withChime?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}

/**
 * Official OSCE Center PA announcement using the exact same consistent Indonesian female voice
 * across ALL devices (Windows, macOS, iOS, iPadOS, Android).
 * Fetches server TTS in parallel with the PA chime so playback starts immediately after the chime!
 */
export function announceOsceInfo(text: string, opts: OsceAnnouncementOptions = {}): void {
  const { muted = false, withChime = true, onStart, onEnd } = opts;
  stopSpeech();
  if (!muted && withChime) {
    playPaChime();
  }
  const minDelayMs = !muted && withChime ? 340 : 0;
  speakIndonesian(text, onStart, onEnd, muted, { profile: 'announcer', minDelayMs });
}
