"use client";

import { useState } from "react";
import type { Pomodoro } from "@/lib/usePomodoro";
import { WORK_PRESETS } from "@/lib/usePomodoro";

/**
 * The full Pomodoro panel (shown inside the modal). Presentational — all state
 * lives in the shared `usePomodoro` hook so the main page can show it running.
 */
export default function FocusTimer({ pomo, onStart }: { pomo: Pomodoro; onStart?: () => void }) {
  const {
    workMinutes,
    secondsLeft,
    running,
    fullSeconds,
    progress,
    isWork,
    mm,
    ss,
    toggle,
    finishNow,
    reset,
    choosePreset,
    setCustomMinutes,
  } = pomo;

  const [customInput, setCustomInput] = useState("");
  const [unit, setUnit] = useState<"min" | "hr">("min");

  function handleToggle() {
    if (!running && onStart) onStart();
    toggle();
  }

  function applyCustom() {
    const raw = parseFloat(customInput);
    if (!isFinite(raw) || raw <= 0) return;
    const mins = unit === "hr" ? Math.round(raw * 60) : Math.round(raw);
    if (mins < 1 || mins > 480) return;
    setCustomMinutes(mins);
    setCustomInput("");
  }

  const isPreset = WORK_PRESETS.includes(workMinutes);
  const idle = !running && secondsLeft === fullSeconds;
  const paused = !running && secondsLeft !== fullSeconds;

  return (
    <section className="rounded-3xl border border-amber-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wide text-stone-400">
            {isWork ? "🍅 Focus" : "☕ Break"}
          </span>
          {/* Presets only make sense before a session starts */}
          {idle && isWork && (
            <div className="flex gap-1">
              {WORK_PRESETS.map((m) => (
                <button
                  key={m}
                  onClick={() => choosePreset(m)}
                  className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                    workMinutes === m
                      ? "bg-amber-400 text-white"
                      : "bg-amber-100 text-amber-700 hover:bg-amber-200"
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Custom time input — only shown before a session starts */}
        {idle && isWork && (
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={1}
              max={unit === "hr" ? 8 : 480}
              step={unit === "hr" ? 0.25 : 1}
              placeholder={unit === "hr" ? "e.g. 1.5" : "e.g. 90"}
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyCustom()}
              className="w-28 rounded-full border border-amber-200 px-2.5 py-1 text-center text-xs text-stone-700 focus:border-amber-400 focus:outline-none"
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
              className="rounded-full bg-stone-100 px-2.5 py-1 text-xs text-stone-600 transition-colors hover:bg-stone-200 disabled:opacity-40"
            >
              Set
            </button>
            {!isPreset && (
              <span className="text-xs text-amber-600">{workMinutes}m set</span>
            )}
          </div>
        )}
      </div>

      <div className="mb-3 text-center">
        <div className="font-mono text-4xl tabular-nums text-stone-800">
          {mm}:{ss}
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isWork ? "bg-amber-400" : "bg-emerald-400"
            }`}
            style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
          />
        </div>
      </div>

      <div className="flex items-center justify-center gap-2">
        {/* Idle: just Start */}
        {idle && (
          <button
            onClick={handleToggle}
            className="rounded-full bg-amber-500 px-6 py-2 text-sm text-white shadow-sm transition-colors hover:bg-amber-600"
          >
            Start
          </button>
        )}
        {/* Running: Pause + Done/Skip */}
        {running && (
          <>
            <button
              onClick={handleToggle}
              className="rounded-full bg-amber-500 px-5 py-2 text-sm text-white shadow-sm transition-colors hover:bg-amber-600"
            >
              Pause
            </button>
            <button
              onClick={finishNow}
              className="rounded-full bg-stone-100 px-4 py-2 text-sm text-stone-600 transition-colors hover:bg-stone-200"
            >
              {isWork ? "Done ✓" : "Skip break"}
            </button>
          </>
        )}
        {/* Paused: Resume + Reset */}
        {paused && (
          <>
            <button
              onClick={handleToggle}
              className="rounded-full bg-amber-500 px-5 py-2 text-sm text-white shadow-sm transition-colors hover:bg-amber-600"
            >
              Resume
            </button>
            <button
              onClick={reset}
              className="rounded-full bg-stone-100 px-4 py-2 text-sm text-stone-600 transition-colors hover:bg-stone-200"
            >
              Reset
            </button>
          </>
        )}
      </div>
    </section>
  );
}
