"use client";

import { useEffect, useState } from "react";
import type { AlarmSound, Coat, Theme } from "@/types";
import CoatPicker from "@/components/CoatPicker";
import ThemePicker from "@/components/ThemePicker";
import { playAlarm } from "@/lib/sound";

export const DEFAULT_NAME = "Mochi";

type Draft = { name: string; coat: Coat; theme: Theme; alarm: AlarmSound };

const ALARM_OPTIONS: { value: AlarmSound; emoji: string; label: string }[] = [
  { value: "chime", emoji: "🎵", label: "Chime" },
  { value: "bell",  emoji: "🔔", label: "Bell" },
  { value: "pluck", emoji: "🎹", label: "Xylophone" },
  { value: "soft",  emoji: "🌸", label: "Soft" },
];

export default function ShibaSettings({
  open,
  onClose,
  coat,
  name,
  soundOn,
  alarmSound,
  alarmVolume,
  alarmMuted,
  theme,
  onSoundChange,
  onAlarmVolumeChange,
  onAlarmMutedChange,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  coat: Coat;
  name: string;
  soundOn: boolean;
  alarmSound: AlarmSound;
  alarmVolume: number;
  alarmMuted: boolean;
  theme: Theme;
  onSoundChange: (v: boolean) => void;
  onAlarmVolumeChange: (v: number) => void;
  onAlarmMutedChange: (v: boolean) => void;
  onSave: (next: { name: string; coat: Coat; theme: Theme; alarm: AlarmSound }) => void;
}) {
  // Single source of truth for the committed (draft + Save) settings.
  // To add a setting: add it to Draft + the `live` object, then wire its input
  // to `draft.<x>` / `set("<x>", …)`. Reset, dirty check, and save come for free.
  const live: Draft = { name, coat, theme, alarm: alarmSound };
  const [draft, setDraft] = useState<Draft>(live);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  // Reset the draft to live values each time the modal opens. Done during
  // render (not in an effect) per React's "adjust state on prop change" pattern.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(live);
  }

  // Live preview: apply the draft theme to the DOM immediately as user picks.
  useEffect(() => {
    if (open) {
      document.documentElement.dataset.theme = draft.theme;
    }
  }, [open, draft.theme]);

  const cleanName = draft.name.trim() || DEFAULT_NAME;
  const normalized: Draft = { ...draft, name: cleanName };
  const dirty = (Object.keys(live) as (keyof Draft)[]).some(
    (k) => normalized[k] !== live[k]
  );

  function handleClose() {
    document.documentElement.dataset.theme = theme;
    onClose();
  }

  function save() {
    onSave({ name: cleanName, coat: draft.coat, theme: draft.theme, alarm: draft.alarm });
    onClose();
  }

  const displayVol = alarmMuted ? 0 : Math.round(alarmVolume * 100);

  return (
    <div
      className={`fixed inset-0 z-50 items-center justify-center bg-stone-900/20 p-4 backdrop-blur-sm ${
        open ? "flex" : "hidden"
      }`}
      onClick={handleClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-sm flex-col rounded-3xl border border-[var(--accent-border)] bg-white shadow-xl"
        style={{ maxHeight: "calc(100dvh - 2rem)" }}
      >
        {/* Sticky header */}
        <div className="flex shrink-0 items-center justify-between pl-6 pr-5 pb-4 pt-6">
          <h2 className="text-base font-semibold uppercase tracking-wide text-stone-600">
            Settings
          </h2>
          <button
            onClick={handleClose}
            aria-label="Close"
            className="rounded-full p-1 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-600"
          >
            ✕
          </button>
        </div>

        {/* Scrollable content */}
        <div className="settings-scroll mr-2 flex-1 overflow-y-auto pl-6 pr-4 pb-2">

        <label className="block">
          <span className="text-xs uppercase tracking-wide text-stone-500">Name</span>
          <input
            type="text"
            value={draft.name}
            onChange={(e) => set("name", e.target.value)}
            maxLength={20}
            placeholder={DEFAULT_NAME}
            className="mt-1.5 w-full rounded-xl border border-[var(--accent-border)] bg-[var(--accent-light)] px-3 py-2 text-sm text-stone-800 outline-none transition-colors focus:border-[var(--accent-muted)] focus:bg-white"
          />
        </label>

        <div className="mt-5">
          <span className="text-xs uppercase tracking-wide text-stone-500">Coat</span>
          <div className="mt-2">
            <CoatPicker coat={draft.coat} onChange={(v) => set("coat", v)} />
          </div>
        </div>

        <div className="mt-5">
          <span className="text-xs uppercase tracking-wide text-stone-500">Theme</span>
          <div className="mt-2">
            <ThemePicker theme={draft.theme} onChange={(v) => set("theme", v)} />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <span className="text-xs uppercase tracking-wide text-stone-500">
            Task completion sound
          </span>
          <button
            type="button"
            onClick={() => onSoundChange(!soundOn)}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
              soundOn ? "bg-[var(--accent-muted)]" : "bg-stone-200"
            }`}
            aria-pressed={soundOn}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                soundOn ? "translate-x-4" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {/* Timer alarm sound picker */}
        <div className="mt-5">
          <span className="text-xs uppercase tracking-wide text-stone-500">Timer alarm</span>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {ALARM_OPTIONS.map(({ value, emoji, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  set("alarm", value);
                  playAlarm(value, alarmMuted ? 0.5 : alarmVolume);
                }}
                className={`flex flex-col items-center gap-0.5 rounded-xl border py-2 text-center transition-colors ${
                  draft.alarm === value
                    ? "border-[var(--accent-muted)] bg-[var(--accent-light)]"
                    : "border-[var(--accent-border)] bg-white hover:bg-[var(--accent-light)]"
                }`}
              >
                <span className="text-lg leading-none">{emoji}</span>
                <span className="text-[10px] text-stone-500">{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Alarm volume */}
        <div className="mt-4">
          <span className="text-xs uppercase tracking-wide text-stone-500">Alarm volume</span>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onAlarmMutedChange(!alarmMuted)}
              className="text-lg leading-none text-stone-500 transition-colors hover:text-stone-700"
              title={alarmMuted ? "Unmute alarm" : "Mute alarm"}
            >
              {alarmMuted ? "🔇" : "🔊"}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={displayVol}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                if (alarmMuted && v > 0) onAlarmMutedChange(false);
                if (v === 0) onAlarmMutedChange(true);
                onAlarmVolumeChange(v === 0 ? alarmVolume : v);
              }}
              className="flex-1 accent-[var(--accent)]"
            />
            <span className="w-8 text-right text-xs tabular-nums text-stone-400">
              {displayVol}%
            </span>
          </div>
        </div>

        </div>{/* end scrollable content */}

        {/* Sticky footer */}
        <div className="flex shrink-0 justify-end gap-2 border-t border-[var(--accent-light)] pl-6 pr-5 pb-6 pt-4">
          <button
            onClick={handleClose}
            className="rounded-full bg-stone-100 px-4 py-2 text-sm text-stone-600 transition-colors hover:bg-stone-200"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={!dirty}
            className="rounded-full bg-[var(--accent)] px-5 py-2 text-sm text-white shadow-sm transition-colors hover:bg-[var(--accent-dark)] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 disabled:shadow-none"
          >
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}
