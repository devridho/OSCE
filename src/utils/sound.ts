// 100% Procedural Web Audio API sound effects + Indonesian Speech Synthesis helper

let audioCtx: AudioContext | null = null;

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
  playTone(392, 0.12, 'sine', 0.08, 0);
  playTone(523.25, 0.24, 'sine', 0.1, 0.1);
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
