import type { AlarmSound } from "@/types";

function makeCtx(): AudioContext | null {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    const ctx = new Ctor();
    void ctx.resume?.();
    return ctx;
  } catch {
    return null;
  }
}

export function playAlarm(type: AlarmSound, volume = 1): void {
  try {
    const vol = Math.max(0, Math.min(1, volume));
    switch (type) {
      case "chime": playChime(vol); break;
      case "bell":  playBell(vol);  break;
      case "pluck": playPluck(vol); break;
      case "soft":  playSoft(vol);  break;
    }
  } catch {
    // audio unavailable — silently skip
  }
}

/** Ascending C-E-G arpeggio, triangle wave, 3 runs (~1.8 s). */
function playChime(vol: number): void {
  const ctx = makeCtx();
  if (!ctx) return;
  const freqs = [523, 659, 784]; // C5, E5, G5
  const notes = [...freqs, ...freqs, ...freqs];
  const step = 0.18;
  let last: OscillatorNode | null = null;
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + i * step;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.4 * vol, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.37);
    last = osc;
  });
  if (last) (last as OscillatorNode).onended = () => ctx.close();
}

/** Two resonant bell strikes (E5 then G5) with slow decay (~3 s). */
function playBell(vol: number): void {
  const ctx = makeCtx();
  if (!ctx) return;
  const strikes = [
    { freq: 659, tOffset: 0 },   // E5
    { freq: 784, tOffset: 1.5 }, // G5
  ];
  strikes.forEach(({ freq, tOffset }) => {
    // Fundamental + inharmonic overtone for a bell-like timbre.
    [freq, freq * 2.756].forEach((f, hi) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + tOffset;
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime((hi === 0 ? 0.35 : 0.12) * vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.25);
    });
  });
  setTimeout(() => ctx.close(), 3200);
}

/** Music-box scale up and back down, triangle wave (~1.5 s). */
function playPluck(vol: number): void {
  const ctx = makeCtx();
  if (!ctx) return;
  const up = [1047, 1319, 1568, 1760, 2093]; // C6 E6 G6 A6 C7
  const down = up.slice(0, -1).reverse();
  const notes = [...up, ...down];
  const step = 0.13;
  let last: OscillatorNode | null = null;
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + i * step;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.25 * vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.27);
    last = osc;
  });
  if (last) (last as OscillatorNode).onended = () => ctx.close();
}

/** Very gentle A5→E5 descending pair, sine wave, 3 repeats (~1.5 s). */
function playSoft(vol: number): void {
  const ctx = makeCtx();
  if (!ctx) return;
  const pair = [880, 659]; // A5, E5
  let last: OscillatorNode | null = null;
  for (let r = 0; r < 3; r++) {
    pair.forEach((freq, j) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + r * 0.5 + j * 0.22;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.2 * vol, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.42);
      last = osc;
    });
  }
  if (last) (last as OscillatorNode).onended = () => ctx.close();
}
