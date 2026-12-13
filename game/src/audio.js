// Procedural WebAudio: a slow dusk pad under short synthesized effects.
// Nothing is loaded from disk; the context starts on the first user gesture.

let ctx = null;
let master = null;
let padTimer = null;
let muted = false;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startPad();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

// Pentatonic dusk pad: two detuned triangles through a slow lowpass.
const PAD_CHORDS = [
  [196.0, 293.7, 392.0], // G3 D4 G4
  [174.6, 261.6, 349.2], // F3 C4 F4
  [164.8, 246.9, 329.6], // E3 B3 E4
  [146.8, 220.0, 293.7], // D3 A3 D4
];
let padStep = 0;

function startPad() {
  const playChord = () => {
    if (!ctx) return;
    const chord = PAD_CHORDS[padStep % PAD_CHORDS.length];
    padStep++;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 1.6);
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 4.4);
    filter.connect(gain).connect(master);
    for (const freq of chord) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 8;
      osc.connect(filter);
      osc.start();
      osc.stop(ctx.currentTime + 4.5);
    }
    padTimer = setTimeout(playChord, 4200);
  };
  playChord();
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, vol, filterFreq, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  select: () => tone(660, 0.09, 'sine', 0.1, 880),
  moveStep: () => noiseBurst(0.05, 0.05, 500),
  confirm: () => { tone(523, 0.1, 'triangle', 0.14); tone(784, 0.14, 'triangle', 0.14, null, 0.07); },
  cancel: () => tone(392, 0.1, 'sine', 0.1, 294),
  sword: () => noiseBurst(0.16, 0.22, 2400),
  bow: () => { tone(1180, 0.12, 'sawtooth', 0.05, 420); noiseBurst(0.1, 0.08, 3200); },
  magic: () => { tone(880, 0.3, 'sine', 0.14, 1760); tone(1320, 0.34, 'sine', 0.08, 2349, 0.05); },
  hit: () => { noiseBurst(0.12, 0.26, 300); tone(140, 0.16, 'sine', 0.2, 70); },
  crit: () => { noiseBurst(0.2, 0.3, 1800); tone(1046, 0.22, 'square', 0.08, 1568); },
  miss: () => noiseBurst(0.18, 0.1, 1400),
  heal: () => { tone(659, 0.22, 'sine', 0.12); tone(988, 0.3, 'sine', 0.12, null, 0.1); },
  death: () => tone(330, 0.5, 'triangle', 0.16, 82),
  turn: () => { tone(440, 0.14, 'triangle', 0.12); tone(587, 0.2, 'triangle', 0.12, null, 0.1); },
  enemyTurn: () => { tone(220, 0.18, 'triangle', 0.13); tone(185, 0.26, 'triangle', 0.13, null, 0.12); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.15, null, i * 0.17)),
};
