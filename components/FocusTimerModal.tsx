"use client";

import type { Pomodoro } from "@/lib/usePomodoro";
import FocusTimer from "@/components/FocusTimer";

export default function FocusTimerModal({
  open,
  onClose,
  pomo,
}: {
  open: boolean;
  onClose: () => void;
  pomo: Pomodoro;
}) {
  return (
    <div
      className={`fixed inset-0 z-50 items-center justify-center bg-stone-900/20 p-4 backdrop-blur-sm ${
        open ? "flex" : "hidden"
      }`}
      onClick={onClose}
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm">
        <div className="mb-2 flex justify-end">
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-full bg-white/80 p-1.5 text-stone-400 shadow-sm transition-colors hover:bg-white hover:text-stone-600"
          >
            ✕
          </button>
        </div>
        {/* Starting a session steps the modal out of the way so the running
            timer is visible on the main page. */}
        <FocusTimer pomo={pomo} onStart={onClose} />
      </div>
    </div>
  );
}
