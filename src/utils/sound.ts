// 100% Procedural Web Audio API sound effects + Indonesian Speech Synthesis helper

let audioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudioContext(): void {
  getAudioContext();
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = ctx.sampleRate; // 1 second reusable white noise buffer (Zero GC per step)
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

export function playPhaseBell(): void {
  playTone(659.25, 0.22, 'triangle', 0.12, 0);
  playTone(880, 0.35, 'triangle', 0.12, 0.18);
}

export function playDoorOpen(): void {
  // Subtle metallic latch click when lever handle turns down
  playTone(180, 0.045, 'square', 0.035, 0.03);
  playTone(320, 0.05, 'triangle', 0.05, 0.07);
  // Gentle pneumatic swing & clinical entry chime
  playTone(392, 0.16, 'sine', 0.065, 0.18);
  playTone(523.25, 0.28, 'sine', 0.085, 0.30);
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
  intensity?: number; // 0.4 (slow) .. 1.2 (brisk/sprint)
  sprinting?: boolean;
}

export function getFloorSurfaceForTemplate(templateId: number, playerZ: number): FloorSurfaceType {
  // OSCE corridor outside the door (+Z > 3.7) is tiled hospital hallway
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
    // Natural organic pitch & timing jitter so no two consecutive footsteps sound identical
    const pitchVar = (isLeftFoot ? 1.03 : 0.96) * (0.95 + Math.random() * 0.1);
    const volScale = intensity * (sprinting ? 1.18 : 1.0);

    // Master bus with subtle alternating Left/Right stereo panning for 3D POV immersion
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

    // Layer 1: Low-mid heel impact body thud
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

    // Layer 2: Surface-filtered shoe sole contact & scuff noise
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

    // Layer 3: Subtle secondary toe-roll tap (completes natural human heel-to-toe gait)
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

    // Optional Layer 4: Subtle clinical room reflection for hard tile & warehouse concrete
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

export function speakIndonesian(
  text: string,
  onStart?: () => void,
  onEnd?: () => void,
  muted = false,
): void {
  if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onStart?.();
    window.setTimeout(() => onEnd?.(), Math.min(2600, Math.max(900, text.length * 35)));
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'id-ID';
    utterance.rate = 1.02;
    utterance.pitch = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
    if (idVoice) utterance.voice = idVoice;
    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
  }
}
