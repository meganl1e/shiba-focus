"use client";

import { useEffect, useRef, useState } from "react";
import type { AlarmSound, CompanionContext, CompanionEvent } from "@/types";
import { useLocalStorage } from "@/lib/useLocalStorage";
import { playAlarm } from "@/lib/sound";

export const WORK_PRESETS = [15, 25, 50];
export const BREAK_MINUTES = 5;

type Notify = (event: CompanionEvent, ctx?: Partial<CompanionContext>) => void;

export interface Pomodoro {
  workMinutes: number;
  mode: "work" | "break";
  secondsLeft: number;
  running: boolean;
  /** total seconds for the current mode */
  fullSeconds: number;
  /** 0..1 elapsed */
  progress: number;
  isWork: boolean;
  /** running, or paused mid-session (i.e. there's something to show/manage) */
  active: boolean;
  mm: string;
  ss: string;
  toggle: () => void;
  finishNow: () => void;
  reset: () => void;
  choosePreset: (m: number) => void;
  setCustomMinutes: (m: number) => void;
}

/**
 * The Pomodoro timer's state + behavior, lifted out of the UI so both the
 * settings modal and the main-page status card can share one running timer.
 *
 * Uses an absolute end-time ref rather than per-tick decrements so the timer
 * keeps accurate time even when the browser throttles background tabs.
 */
export function usePomodoro(onEvent: Notify): Pomodoro {
  const [workMinutes, setWorkMinutes] = useState(25);
  const [mode, setMode] = useState<"work" | "break">("work");
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [soundOn] = useLocalStorage<boolean>("shiba.sound", true);
  const [alarmSound] = useLocalStorage<AlarmSound>("shiba.alarm", "chime");
  const [alarmVolume] = useLocalStorage<number>("shiba.alarmVolume", 0.7);
  const [alarmMuted] = useLocalStorage<boolean>("shiba.alarmMuted", false);

  // Absolute ms timestamp when the current phase ends; null when not running.
  const endTimeRef = useRef<number | null>(null);

  const fullSeconds = (mode === "work" ? workMinutes : BREAK_MINUTES) * 60;

  // Tick every 500 ms while running, computing from wall clock so the display
  // stays accurate even if the browser throttles the interval in a hidden tab.
  useEffect(() => {
    if (!running) return;
    const sync = () => {
      if (!endTimeRef.current) return;
      setSecondsLeft(Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000)));
    };
    const id = setInterval(sync, 500);
    return () => clearInterval(id);
  }, [running]);

  // When the tab becomes visible again, immediately resync so there's no stale display.
  useEffect(() => {
    if (!running) return;
    const onVisible = () => {
      if (document.visibilityState === "visible" && endTimeRef.current) {
        setSecondsLeft(Math.max(0, Math.round((endTimeRef.current - Date.now()) / 1000)));
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [running]);

  // Handle reaching zero.
  useEffect(() => {
    if (secondsLeft !== 0 || !running) return;
    endTimeRef.current = null;
    setRunning(false);
    if (mode === "work") {
      if (soundOn && !alarmMuted) playAlarm(alarmSound, alarmVolume);
      onEvent("session_complete", { sessionMinutes: workMinutes });
      setMode("break");
      setSecondsLeft(BREAK_MINUTES * 60);
    } else {
      onEvent("break_end");
      setMode("work");
      setSecondsLeft(workMinutes * 60);
    }
    // onEvent intentionally omitted from deps; guarded by secondsLeft === 0 && running
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, running, mode, workMinutes, soundOn]);

  function toggle() {
    if (running) {
      endTimeRef.current = null;
      setRunning(false);
      return;
    }
    if (secondsLeft === fullSeconds) {
      onEvent(mode === "work" ? "session_start" : "break_start");
    }
    endTimeRef.current = Date.now() + secondsLeft * 1000;
    setRunning(true);
  }

  function finishNow() {
    endTimeRef.current = null;
    setRunning(false);
    if (mode === "work") {
      const elapsed = Math.max(1, Math.round((workMinutes * 60 - secondsLeft) / 60));
      onEvent("session_complete", { sessionMinutes: elapsed });
      setMode("break");
      setSecondsLeft(BREAK_MINUTES * 60);
    } else {
      setMode("work");
      setSecondsLeft(workMinutes * 60);
    }
  }

  function reset() {
    endTimeRef.current = null;
    setRunning(false);
    setMode("work");
    setSecondsLeft(workMinutes * 60);
  }

  function choosePreset(m: number) {
    endTimeRef.current = null;
    setWorkMinutes(m);
    setRunning(false);
    setMode("work");
    setSecondsLeft(m * 60);
  }

  function setCustomMinutes(m: number) {
    endTimeRef.current = null;
    setWorkMinutes(m);
    setRunning(false);
    setMode("work");
    setSecondsLeft(m * 60);
  }

  return {
    workMinutes,
    mode,
    secondsLeft,
    running,
    fullSeconds,
    progress: 1 - secondsLeft / fullSeconds,
    isWork: mode === "work",
    active: running || secondsLeft !== fullSeconds,
    mm: String(Math.floor(secondsLeft / 60)).padStart(2, "0"),
    ss: String(secondsLeft % 60).padStart(2, "0"),
    toggle,
    finishNow,
    reset,
    choosePreset,
    setCustomMinutes,
  };
}
