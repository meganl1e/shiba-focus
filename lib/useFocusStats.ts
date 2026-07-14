"use client";

import { useCallback, useEffect } from "react";
import { useLocalStorage } from "@/lib/useLocalStorage";

/** Persisted productivity stats (localStorage key `shiba.stats`). */
export interface FocusStats {
  day: string; // local YYYY-MM-DD the "today" counts belong to
  sessionsToday: number;
  tasksToday: number;
  tasksTotal: number; // all-time tasks completed — never reset
  streak: number; // consecutive days with ≥1 completed session, as of lastStreakDay
  lastStreakDay: string; // last local day that earned a streak point
}

const INITIAL: FocusStats = {
  day: "",
  sessionsToday: 0,
  tasksToday: 0,
  tasksTotal: 0,
  streak: 0,
  lastStreakDay: "",
};

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

function yesterdayKey(d: Date): string {
  const y = new Date(d);
  y.setDate(y.getDate() - 1);
  return dayKey(y);
}

export interface FocusStatsView {
  sessionsToday: number;
  tasksToday: number;
  tasksTotal: number;
  streak: number;
  recordSession: () => void;
  recordTask: () => void;
  unrecordTask: () => void;
}

/**
 * Today's focus sessions + tasks, an all-time task total, and a daily streak
 * (a day counts once you finish ≥1 focus session). Persisted across reloads.
 *
 * Date is read in effects/handlers — never during render — so the displayed
 * values are simply `raw`, keeping render pure and SSR-safe.
 */
export function useFocusStats(): FocusStatsView {
  const [raw, setRaw, loaded] = useLocalStorage<FocusStats>(
    "shiba.stats",
    INITIAL,
  );

  // After hydration (and across a date change), reset today's counts and expire
  // a streak that's no longer alive. Returns the same object when nothing
  // changed, so there's no extra write/render on a normal same-day load.
  useEffect(() => {
    if (!loaded) return;
    const now = new Date();
    const today = dayKey(now);
    const yesterday = yesterdayKey(now);
    setRaw((prev) => {
      let next = prev;
      if (prev.day !== today) {
        next = { ...next, day: today, sessionsToday: 0, tasksToday: 0 };
      }
      const alive =
        next.lastStreakDay === today || next.lastStreakDay === yesterday;
      if (next.lastStreakDay && !alive) {
        next = { ...next, streak: 0, lastStreakDay: "" };
      }
      return next;
    });
  }, [loaded, setRaw]);

  const recordSession = useCallback(() => {
    const now = new Date();
    const today = dayKey(now);
    const yesterday = yesterdayKey(now);
    setRaw((prev) => {
      const rolled =
        prev.day === today
          ? prev
          : { ...prev, day: today, sessionsToday: 0, tasksToday: 0 };
      const next: FocusStats = {
        ...rolled,
        sessionsToday: rolled.sessionsToday + 1,
      };
      if (next.lastStreakDay !== today) {
        next.streak = next.lastStreakDay === yesterday ? next.streak + 1 : 1;
        next.lastStreakDay = today;
      }
      return next;
    });
  }, [setRaw]);

  const recordTask = useCallback(() => {
    const today = dayKey(new Date());
    setRaw((prev) => {
      const rolled =
        prev.day === today
          ? prev
          : { ...prev, day: today, sessionsToday: 0, tasksToday: 0 };
      return {
        ...rolled,
        tasksToday: rolled.tasksToday + 1,
        tasksTotal: rolled.tasksTotal + 1,
      };
    });
  }, [setRaw]);

  // Reverse a recordTask (e.g. a completed item was un-checked). Floored at 0 so
  // the counts can never go negative across a day rollover.
  const unrecordTask = useCallback(() => {
    const today = dayKey(new Date());
    setRaw((prev) => {
      const rolled =
        prev.day === today
          ? prev
          : { ...prev, day: today, sessionsToday: 0, tasksToday: 0 };
      return {
        ...rolled,
        tasksToday: Math.max(0, rolled.tasksToday - 1),
        tasksTotal: Math.max(0, rolled.tasksTotal - 1),
      };
    });
  }, [setRaw]);

  return {
    sessionsToday: raw.sessionsToday,
    tasksToday: raw.tasksToday,
    tasksTotal: raw.tasksTotal,
    streak: raw.streak,
    recordSession,
    recordTask,
    unrecordTask,
  };
}
