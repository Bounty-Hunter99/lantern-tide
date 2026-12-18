// Tiny synthesized sounds — no audio files, no network.
let ctx = null;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, dur, type = "sine", gain = 0.08, when = 0) {
  const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  const t = a.currentTime + when;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
}
export const sfx = {
  card: () => { tone(520, 0.12, "triangle", 0.06); tone(780, 0.16, "triangle", 0.05, 0.05); },
  hit: () => { tone(140, 0.22, "sawtooth", 0.07); tone(90, 0.3, "sine", 0.1, 0.02); },
  chain: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, "triangle", 0.07, i * 0.09)); },
  shield: () => tone(392, 0.3, "sine", 0.06),
  hurt: () => tone(196, 0.3, "square", 0.045),
  win: () => { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.5, "triangle", 0.08, i * 0.13)); },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.55, "sine", 0.08, i * 0.16)); },
};
