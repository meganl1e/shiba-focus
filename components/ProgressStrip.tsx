"use client";

import type { ReactNode } from "react";

/** A small, subtle row of today's productivity stats under the header. */
export default function ProgressStrip({
  streak,
  sessionsToday,
  tasksToday,
  tasksTotal,
}: {
  streak: number;
  sessionsToday: number;
  tasksToday: number;
  tasksTotal: number;
}) {
  const hasAny = streak >= 1 || sessionsToday > 0 || tasksToday > 0 || tasksTotal > 0;

  if (!hasAny) {
    return (
      <p className="text-center text-xs text-stone-400">
        Complete a focus session or task to start building your stats 🐾
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-stone-500">
      {streak >= 1 && (
        <Chip title="Daily streak — days in a row you've finished a focus session">
          🔥 {streak}-day streak
        </Chip>
      )}
      {sessionsToday > 0 && (
        <Chip title="Focus sessions completed today">🍅 {sessionsToday} today</Chip>
      )}
      {tasksToday > 0 && (
        <Chip title="Tasks completed today">✓ {tasksToday} done today</Chip>
      )}
      {tasksTotal > 0 && (
        <Chip title="Tasks completed all-time">🏆 {tasksTotal} all-time</Chip>
      )}
    </div>
  );
}

function Chip({ children, title }: { children: ReactNode; title: string }) {
  return (
    <span
      title={title}
      className="rounded-full border border-[var(--accent-border)] bg-white/70 px-3 py-1"
    >
      {children}
    </span>
  );
}
