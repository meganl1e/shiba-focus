/** Three ascending tones, played twice, when a Pomodoro work session ends. */
export function playTimerEnd(): void {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    // Resume in case the context started suspended (autoplay policies).
    void ctx.resume?.();

    const freqs = [523, 659, 784]; // C5, E5, G5
    const notes: number[] = [...freqs, ...freqs]; // play the run twice
    const step = 0.2;
    let last: OscillatorNode | null = null;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * step;
      osc.type = "triangle"; // richer/louder-sounding than a pure sine
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.6, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
      last = osc;
    });

    if (last) (last as OscillatorNode).onended = () => ctx.close();
  } catch {
    // audio not available — silently skip
  }
}
