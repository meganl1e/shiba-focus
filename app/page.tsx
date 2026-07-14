"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ShibaCompanion from "@/components/ShibaCompanion";
import ShibaSettings, { DEFAULT_NAME } from "@/components/ShibaSettings";
import PomodoroStatus from "@/components/PomodoroStatus";
import ProgressStrip from "@/components/ProgressStrip";
import TaskList from "@/components/TaskList";
import type { AlarmSound, CompanionContext, CompanionEvent, Expression, Coat, Theme } from "@/types";
import { useLocalStorage } from "@/lib/useLocalStorage";
import { usePomodoro } from "@/lib/usePomodoro";
import { useFocusStats } from "@/lib/useFocusStats";
import { useNotifications } from "@/lib/useNotifications";
import { cannedResponse, idleChatter } from "@/lib/companionPrompts";

const IDLE_MS = 3 * 60 * 1000; // nudge after ~3 min of no activity
const REACTION_MS = 7000; // how long a spoken line + reaction face lingers
const PET_MS = 2800; // a pet boop is brief, so Mochi soon resumes wandering
const PET_HINT_DELAY = 8000; // show the "you can pet me" hint after the greeting clears
const PET_HINT_MS = 6000; // how long that one-time hint lingers
const CHATTER_MIN_MS = 35000; // soonest a spontaneous idle aside can appear
const CHATTER_MAX_MS = 80000; // latest a spontaneous idle aside can appear
const CHATTER_MS = 4500; // how long a spontaneous aside lingers

function timeOfDay(): CompanionContext["timeOfDay"] {
  const h = new Date().getHours();
  if (h < 5) return "night";
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 21) return "evening";
  return "night";
}

export default function Home() {
  // Ambient face reflects the current state; a transient "reaction" (with a
  // spoken line) temporarily overrides it.
  const [coat, setCoat] = useLocalStorage<Coat>("shiba.coat", "red");
  const [name, setName] = useLocalStorage<string>("shiba.name", DEFAULT_NAME);
  const [soundOn, setSoundOn] = useLocalStorage<boolean>("shiba.sound", true);
  const [alarmSound, setAlarmSound] = useLocalStorage<AlarmSound>("shiba.alarm", "chime");
  const [alarmVolume, setAlarmVolume] = useLocalStorage<number>("shiba.alarmVolume", 0.7);
  const [alarmMuted, setAlarmMuted] = useLocalStorage<boolean>("shiba.alarmMuted", false);
  const [theme, setTheme] = useLocalStorage<Theme>("shiba.theme", "peach");
  const [petHintSeen, setPetHintSeen, petHintLoaded] = useLocalStorage<boolean>(
    "shiba.petHintSeen",
    false,
  );
  const {
    sessionsToday,
    tasksToday,
    tasksTotal,
    streak,
    recordSession,
    recordTask,
    unrecordTask,
  } = useFocusStats();
  const { requestPermission, sendNotification } = useNotifications();
  const [ambient, setAmbient] = useState<Expression>("idle");
  const [reaction, setReaction] = useState<{
    expression: Expression;
    message: string;
  } | null>(null);
  const [thinking, setThinking] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);

  const ambientRef = useRef<Expression>("idle");
  const sessionsRef = useRef(0);
  const reactionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const petHintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speakingRef = useRef(false);
  const notifyRef = useRef<(e: CompanionEvent, c?: Partial<CompanionContext>) => void>(
    () => {},
  );

  useEffect(() => {
    ambientRef.current = ambient;
  }, [ambient]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Mirror "is a line currently showing?" into a ref so timers can read it.
  useEffect(() => {
    speakingRef.current = reaction !== null;
  }, [reaction]);

  const scheduleIdle = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    const tick = () => {
      // Don't nudge while a focus session is clearly in progress.
      if (ambientRef.current === "focused") {
        idleTimer.current = setTimeout(tick, IDLE_MS);
      } else {
        notifyRef.current("idle_nudge");
      }
    };
    idleTimer.current = setTimeout(tick, IDLE_MS);
  }, []);

  // Show a spoken line + reaction face, clearing it after `duration`.
  const showReaction = useCallback(
    (expr: Expression, msg: string, duration = REACTION_MS) => {
      setReaction({ expression: expr, message: msg });
      if (reactionTimer.current) clearTimeout(reactionTimer.current);
      reactionTimer.current = setTimeout(() => setReaction(null), duration);
    },
    [],
  );

  // Spontaneous "idle life": every so often, when Mochi is idle, the tab is
  // visible, and he isn't already speaking, he has a little unprompted moment
  // (a yawn, a stretch, a tail wag). Reschedules itself with a fresh interval.
  const scheduleChatter = useCallback(() => {
    if (chatterTimer.current) clearTimeout(chatterTimer.current);
    const nextDelay = () =>
      CHATTER_MIN_MS + Math.random() * (CHATTER_MAX_MS - CHATTER_MIN_MS);
    const tick = () => {
      const idle = ambientRef.current !== "focused";
      const quiet = !speakingRef.current;
      const visible = document.visibilityState === "visible";
      if (idle && quiet && visible) {
        const { message, expression } = idleChatter();
        showReaction(expression, message, CHATTER_MS);
      }
      chatterTimer.current = setTimeout(tick, nextDelay());
    };
    chatterTimer.current = setTimeout(tick, nextDelay());
  }, [showReaction]);

  const notify = useCallback(
    async (event: CompanionEvent, ctx?: Partial<CompanionContext>) => {
      // Ambient face transitions.
      if (event === "session_start") {
        setAmbient("focused");
        requestPermission();
      } else if (
        event === "session_complete" ||
        event === "break_start" ||
        event === "all_tasks_done"
      )
        setAmbient("idle");

      if (event === "session_complete") {
        sessionsRef.current += 1;
        recordSession();
        const mins = ctx?.sessionMinutes ?? 0;
        sendNotification(
          "Time for a break!",
          mins > 0 ? `You focused for ${mins} minute${mins !== 1 ? "s" : ""}.` : "Great work!",
          "☕",
        );
      } else if (event === "break_end") {
        sendNotification("Break's over!", "Ready to focus again?", "🐾");
      } else if (event === "task_completed" || event === "all_tasks_done") {
        recordTask();
      }

      const context: CompanionContext = {
        ...ctx,
        completedSessions: sessionsRef.current,
        timeOfDay: timeOfDay(),
      };

      setThinking(true);
      try {
        const res = await fetch("/api/companion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ event, context }),
        });
        const data = (await res.json()) as {
          message?: string;
          expression?: Expression;
        };
        if (data?.message) {
          showReaction(data.expression ?? "happy", data.message);
        }
      } catch {
        // network hiccup — the Shiba just stays quiet
      } finally {
        setThinking(false);
      }

      scheduleIdle();
      scheduleChatter();
    },
    [scheduleIdle, scheduleChatter, showReaction, recordSession, recordTask, requestPermission, sendNotification],
  );

  // Petting Mochi: an instant, local, affectionate reaction (no network).
  const handlePet = useCallback(() => {
    if (petHintTimer.current) {
      clearTimeout(petHintTimer.current);
      petHintTimer.current = null;
    }
    if (!petHintSeen) setPetHintSeen(true);
    const { message, expression } = cannedResponse("pet");
    showReaction(expression, message, PET_MS);
    scheduleIdle();
  }, [petHintSeen, setPetHintSeen, showReaction, scheduleIdle]);

  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);

  // Greet once on load, and start the idle watch.
  const greeted = useRef(false);
  useEffect(() => {
    if (greeted.current) return;
    greeted.current = true;
    notify("greeting");
  }, [notify]);

  // One-time hint that Mochi is pettable, shown after the greeting clears.
  useEffect(() => {
    if (!petHintLoaded || petHintSeen) return;
    petHintTimer.current = setTimeout(() => {
      showReaction("happy", "psst… you can pet me! 🐾", PET_HINT_MS);
      setPetHintSeen(true);
      petHintTimer.current = null;
    }, PET_HINT_DELAY);
    return () => {
      if (petHintTimer.current) {
        clearTimeout(petHintTimer.current);
        petHintTimer.current = null;
      }
    };
  }, [petHintLoaded, petHintSeen, setPetHintSeen, showReaction]);

  // Clean up timers on unmount.
  useEffect(
    () => () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
      if (reactionTimer.current) clearTimeout(reactionTimer.current);
      if (petHintTimer.current) clearTimeout(petHintTimer.current);
      if (chatterTimer.current) clearTimeout(chatterTimer.current);
    },
    [],
  );

  // Pomodoro timer lives here so the main page can show it running.
  const pomo = usePomodoro(notify);

  const expression = reaction?.expression ?? ambient;
  const message = reaction?.message ?? null;

  const shibaName = name.trim() || DEFAULT_NAME;

  return (
    <>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-6 px-4 pb-20 pt-6">
        <header className="text-center">
          <h1
            className="text-4xl font-medium tracking-tight"
            style={{ color: "var(--theme-title)" }}
          >
            Shiba Focus
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            your tiny task companion
          </p>
        </header>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {!pomo.active && (
            <button
              onClick={() => setTimerOpen((o) => !o)}
              className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium shadow-sm transition-colors ${
                timerOpen
                  ? "bg-[var(--accent-dark)] text-white hover:bg-[var(--accent-dark)]"
                  : "bg-[var(--accent)] text-white hover:bg-[var(--accent-dark)]"
              }`}
            >
              <ClockIcon />
              {timerOpen ? "Close Timer" : "Pomodoro"}
            </button>
          )}
          {pomo.active && (
            <button
              onClick={() => { pomo.reset(); setTimerOpen(false); }}
              className="flex items-center gap-2 rounded-full bg-rose-100 px-5 py-2.5 text-sm font-medium text-rose-600 shadow-sm transition-colors hover:bg-rose-200"
            >
              <StopIcon />
              End Session
            </button>
          )}
          <button
            onClick={() => setSettingsOpen(true)}
            className="flex items-center gap-2 rounded-full border border-[var(--accent-border)] bg-white px-5 py-2.5 text-sm font-medium text-stone-600 shadow-sm transition-colors hover:bg-[var(--accent-light)]"
          >
            <GearIcon />
            Settings
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateRows: timerOpen ? "1fr" : "0fr",
            opacity: timerOpen ? 1 : 0,
            transition: "grid-template-rows 280ms ease, opacity 220ms ease",
          }}
          className="w-full max-w-md"
        >
          <div className="overflow-hidden">
            <PomodoroStatus pomo={pomo} />
          </div>
        </div>

        <ShibaCompanion
          expression={expression}
          message={message}
          thinking={thinking}
          coat={coat}
          name={shibaName}
          onPet={handlePet}
        />

        <div className="flex w-full max-w-md flex-col gap-3">
          <ProgressStrip
            streak={streak}
            sessionsToday={sessionsToday}
            tasksToday={tasksToday}
            tasksTotal={tasksTotal}
          />
          <TaskList onEvent={notify} onUncomplete={unrecordTask} soundOn={soundOn} />
        </div>

      </main>

      <ShibaSettings
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        coat={coat}
        name={name}
        soundOn={soundOn}
        alarmSound={alarmSound}
        alarmVolume={alarmVolume}
        alarmMuted={alarmMuted}
        theme={theme}
        onSoundChange={setSoundOn}
        onAlarmVolumeChange={setAlarmVolume}
        onAlarmMutedChange={setAlarmMuted}
        onSave={({ name: n, coat: c, theme: t, alarm: a }) => {
          setName(n);
          setCoat(c);
          setTheme(t);
          setAlarmSound(a);
        }}
      />
    </>
  );
}

function ClockIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="16" height="16" rx="2" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
