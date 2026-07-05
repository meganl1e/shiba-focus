"use client";

import { useState } from "react";
import type { Pomodoro } from "@/lib/usePomodoro";
import { WORK_PRESETS } from "@/lib/usePomodoro";

export default function PomodoroStatus({ pomo }: { pomo: Pomodoro }) {
  const {
    isWork, running, mm, ss, progress,
    toggle, finishNow, reset,
    workMinutes, choosePreset, setCustomMinutes, secondsLeft, fullSeconds,
  } = pomo;

  const [customInput, setCustomInput] = useState("");
  const [unit, setUnit] = useState<"min" | "hr">("min");
  const [customOpen, setCustomOpen] = useState(false);

  function applyCustom() {
    const raw = parseFloat(customInput);
    if (!isFinite(raw) || raw <= 0) return;
    const mins = unit === "hr" ? Math.round(raw * 60) : Math.round(raw);
    if (mins < 1 || mins > 480) return;
    setCustomMinutes(mins);
    setCustomInput("");
    setCustomOpen(false);
  }

  const isPreset = WORK_PRESETS.includes(workMinutes);
  const idle = !running && secondsLeft === fullSeconds;
  const paused = !running && secondsLeft !== fullSeconds;

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--accent-border)] bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">

        {/* Status dot */}
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          {running && (
            <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${isWork ? "bg-[var(--accent-muted)]" : "bg-emerald-400"}`} />
          )}
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
            idle ? "bg-stone-200" : isWork ? "bg-[var(--accent)]" : "bg-emerald-500"
          }`} />
        </span>

        {/* Label + time */}
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wide text-stone-400">
            {idle ? (isWork ? "Ready to focus" : "Ready for a break") : isWork ? "Focusing" : "On a break"}
            {paused && " · paused"}
          </div>
          <div className="font-mono text-2xl leading-none tabular-nums text-stone-800">
            {mm}:{ss}
          </div>
        </div>

        {/* Controls */}
        <div className="ml-auto flex items-center gap-1.5">
          {idle && isWork && (
            <>
              {WORK_PRESETS.map((m) => (
                <button
                  key={m}
                  onClick={() => { setCustomOpen(false); choosePreset(m); }}
                  className={`rounded-full px-2 py-1 text-xs transition-colors ${
                    workMinutes === m
                      ? "bg-[var(--accent-muted)] text-white"
                      : "bg-[var(--accent-light)] text-stone-600 hover:bg-[var(--accent-border)]"
                  }`}
                >
                  {m}m
                </button>
              ))}
              <button
                onClick={() => setCustomOpen((o) => !o)}
                className={`rounded-full px-2 py-1 text-xs transition-colors ${
                  customOpen || !isPreset
                    ? "bg-[var(--accent-muted)] text-white"
                    : "bg-[var(--accent-light)] text-stone-600 hover:bg-[var(--accent-border)]"
                }`}
              >
                {!isPreset ? `${workMinutes}m` : "Custom"}
              </button>
              <button
                onClick={toggle}
                className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs text-white shadow-sm transition-colors hover:bg-[var(--accent-dark)]"
              >
                Start
              </button>
            </>
          )}
          {idle && !isWork && (
            <button
              onClick={toggle}
              className="rounded-full bg-emerald-500 px-4 py-1.5 text-xs text-white shadow-sm transition-colors hover:bg-emerald-600"
            >
              Start break
            </button>
          )}
          {running && (
            <>
              <button
                onClick={toggle}
                className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs text-white transition-colors hover:bg-[var(--accent-dark)]"
              >
                Pause
              </button>
              <button
                onClick={finishNow}
                className="rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-600 transition-colors hover:bg-stone-200"
              >
                {isWork ? "Done ✓" : "Skip"}
              </button>
            </>
          )}
          {paused && (
            <>
              <button
                onClick={toggle}
                className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs text-white transition-colors hover:bg-[var(--accent-dark)]"
              >
                Resume
              </button>
              <button
                onClick={reset}
                className="rounded-full bg-stone-100 px-3 py-1.5 text-xs text-stone-600 transition-colors hover:bg-stone-200"
              >
                Reset
              </button>
            </>
          )}
        </div>
      </div>

      {/* Custom time — revealed by the Custom button, before a work session starts */}
      {idle && isWork && customOpen && (
        <div className="mt-3 flex items-center gap-1.5 border-t border-[var(--accent-light)] pt-3">
          <input
            type="number"
            min={1}
            max={unit === "hr" ? 8 : 480}
            step={unit === "hr" ? 0.25 : 1}
            placeholder={unit === "hr" ? "hours, e.g. 1.5" : "minutes, e.g. 90"}
            autoFocus
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && applyCustom()}
            className="min-w-0 flex-1 rounded-full border border-[var(--accent-border)] px-3 py-1 text-xs text-stone-700 focus:border-[var(--accent-muted)] focus:outline-none"
          />
          <button
            onClick={() => setUnit("min")}
            className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
              unit === "min"
                ? "bg-[var(--accent-muted)] text-white"
                : "bg-[var(--accent-light)] text-stone-600 hover:bg-[var(--accent-border)]"
            }`}
          >
            min
          </button>
          <button
            onClick={() => setUnit("hr")}
            className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
              unit === "hr"
                ? "bg-[var(--accent-muted)] text-white"
                : "bg-[var(--accent-light)] text-stone-600 hover:bg-[var(--accent-border)]"
            }`}
          >
            hr
          </button>
          <button
            onClick={applyCustom}
            disabled={!customInput}
            className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs text-white shadow-sm transition-colors hover:bg-[var(--accent-dark)] disabled:opacity-40"
          >
            Set
          </button>
        </div>
      )}

      {/* Progress bar — hidden when idle */}
      {!idle && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--accent-light)]">
          <div
            className={`h-full rounded-full ${isWork ? "bg-[var(--accent-muted)]" : "bg-emerald-400"}`}
            style={{
              width: `${Math.min(100, Math.max(0, progress * 100))}%`,
              transition: running ? "width 950ms linear" : "none",
            }}
          />
        </div>
      )}
    </div>
  );
}
