// Sprout Seasons — tiny synthesized sound effects.
// One clear job: every blip the garden makes, built with the Web Audio API
// from oscillators, so the game ships no sound files at all.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function audioContext() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type, vol, when = 0, slideTo = null) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime + when);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + when + dur);
    gain.gain.setValueAtTime(0.0001, ac.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(vol, ac.currentTime + when + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(ac.currentTime + when);
    osc.stop(ac.currentTime + when + dur + 0.05);
  } catch {
    // Sound is garnish: a missing audio device must never break the game.
  }
}

export const sfx = {
  plant() { tone(420, 0.12, 'sine', 0.12, 0, 240); },
  water() { tone(900, 0.25, 'sine', 0.07, 0, 320); tone(700, 0.2, 'sine', 0.05, 0.08, 260); },
  harvest() { tone(660, 0.1, 'triangle', 0.12); tone(880, 0.14, 'triangle', 0.12, 0.08); },
  coin() { tone(1320, 0.09, 'square', 0.05); tone(1760, 0.16, 'square', 0.05, 0.07); },
  error() { tone(160, 0.16, 'sawtooth', 0.06, 0, 110); },
  shoo() { tone(500, 0.08, 'square', 0.06, 0, 900); },
  dayEnd() { tone(523, 0.14, 'triangle', 0.1); tone(659, 0.14, 'triangle', 0.1, 0.12); tone(784, 0.22, 'triangle', 0.1, 0.24); },
  rain() { tone(1200, 0.3, 'sine', 0.03, 0, 500); },
};
