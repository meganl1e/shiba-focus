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
    <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">

        {/* Status dot */}
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          {running && (
            <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${isWork ? "bg-amber-400" : "bg-emerald-400"}`} />
          )}
          <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
            idle ? "bg-stone-200" : isWork ? "bg-amber-500" : "bg-emerald-500"
          }`} />
        </span>

        {/* Label + time */}
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wide text-stone-400">
            {idle ? "Ready to focus" : isWork ? "Focusing" : "On a break"}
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
                      ? "bg-amber-400 text-white"
                      : "bg-amber-100 text-amber-700 hover:bg-amber-200"
                  }`}
                >
                  {m}m
                </button>
              ))}
              <button
                onClick={() => setCustomOpen((o) => !o)}
                className={`rounded-full px-2 py-1 text-xs transition-colors ${
                  customOpen || !isPreset
                    ? "bg-amber-400 text-white"
                    : "bg-amber-100 text-amber-700 hover:bg-amber-200"
                }`}
              >
                {!isPreset ? `${workMinutes}m` : "Custom"}
              </button>
              <button
                onClick={toggle}
                className="rounded-full bg-amber-500 px-4 py-1.5 text-xs text-white shadow-sm transition-colors hover:bg-amber-600"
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
                className="rounded-full bg-amber-500 px-4 py-1.5 text-xs text-white transition-colors hover:bg-amber-600"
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
                className="rounded-full bg-amber-500 px-4 py-1.5 text-xs text-white transition-colors hover:bg-amber-600"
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
        <div className="mt-3 flex items-center gap-1.5 border-t border-amber-100 pt-3">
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
            className="min-w-0 flex-1 rounded-full border border-amber-200 px-3 py-1 text-xs text-stone-700 focus:border-amber-400 focus:outline-none"
          />
          <button
            onClick={() => setUnit("min")}
            className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
              unit === "min"
                ? "bg-amber-400 text-white"
                : "bg-amber-100 text-amber-700 hover:bg-amber-200"
            }`}
          >
            min
          </button>
          <button
            onClick={() => setUnit("hr")}
            className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
              unit === "hr"
                ? "bg-amber-400 text-white"
                : "bg-amber-100 text-amber-700 hover:bg-amber-200"
            }`}
          >
            hr
          </button>
          <button
            onClick={applyCustom}
            disabled={!customInput}
            className="rounded-full bg-amber-500 px-3 py-1 text-xs text-white shadow-sm transition-colors hover:bg-amber-600 disabled:opacity-40"
          >
            Set
          </button>
        </div>
      )}

      {/* Progress bar — hidden when idle */}
      {!idle && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${isWork ? "bg-amber-400" : "bg-emerald-400"}`}
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>
      )}
    </div>
  );
}
