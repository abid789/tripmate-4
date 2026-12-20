/**
 * Lightweight Web Audio API sound effects for TRIPMATE LUDO.
 * Zero external audio downloads; respects user soundEnabled setting; never autoplays.
 */

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  delay = 0
) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playDiceRollSound(enabled: boolean) {
  if (!enabled) return;
  for (let i = 0; i < 4; i++) {
    playTone(280 + i * 65, 0.055, 'triangle', 0.05, i * 0.055);
  }
}

export function playStepSound(enabled: boolean) {
  if (!enabled) return;
  playTone(520, 0.06, 'sine', 0.05);
}

export function playSixSound(enabled: boolean) {
  if (!enabled) return;
  playTone(523.25, 0.1, 'triangle', 0.08, 0);
  playTone(659.25, 0.1, 'triangle', 0.08, 0.08);
  playTone(783.99, 0.18, 'triangle', 0.09, 0.16);
}

export function playCaptureSound(enabled: boolean) {
  if (!enabled) return;
  playTone(440, 0.1, 'sawtooth', 0.07, 0);
  playTone(220, 0.22, 'sawtooth', 0.08, 0.07);
}

export function playHomeSound(enabled: boolean) {
  if (!enabled) return;
  playTone(523.25, 0.1, 'sine', 0.08, 0);
  playTone(659.25, 0.1, 'sine', 0.08, 0.09);
  playTone(1046.5, 0.28, 'sine', 0.1, 0.18);
}

export function playWinSound(enabled: boolean) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((n, i) => playTone(n, i === notes.length - 1 ? 0.5 : 0.14, 'triangle', 0.09, i * 0.1));
}
