"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CompanionContext, CompanionEvent, Task } from "@/types";
import { useLocalStorage } from "@/lib/useLocalStorage";

type Notify = (event: CompanionEvent, ctx?: Partial<CompanionContext>) => void;

// useLayoutEffect on the client, useEffect on the server (avoids the SSR warning).
const useBrowserLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

const CONFETTI_COLORS = [
  "#ea9551",
  "#f7a8b0",
  "#ffe08a",
  "#9ad0c2",
  "#f6b878",
  "#ffffff",
];

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function playChime() {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
    osc.onended = () => ctx.close();
  } catch {
    // audio not available — silently skip
  }
}

export default function TaskList({ onEvent }: { onEvent: Notify }) {
  const [tasks, setTasks] = useLocalStorage<Task[]>("shiba.tasks", []);
  const [soundOn, setSoundOn] = useLocalStorage<boolean>("shiba.sound", true);
  const [title, setTitle] = useState("");
  const [burst, setBurst] = useState(0); // bump to replay the confetti animation
  const [burstPos, setBurstPos] = useState<{ top: number; left: number } | null>(
    null,
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [showCompleted, setShowCompleted] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const prevRects = useRef<Map<string, DOMRect>>(new Map());
  const sectionRef = useRef<HTMLElement>(null);

  const remaining = tasks.filter((t) => !t.done).length;
  const completed = tasks.length - remaining;

  // Active tasks first (starred pinned to the top), completed sink to the
  // bottom. Stable sort keeps insertion order within each group.
  const ordered = [...tasks].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      Number(!!b.starred) - Number(!!a.starred),
  );
  const active = ordered.filter((t) => !t.done);
  const done = ordered.filter((t) => t.done);
  // Identity of the current order — drives the reorder animation so it fires
  // only on real reorders, not on every render (e.g. typing in the add box).
  const orderSig = ordered.map((t) => t.id).join("|");

  function addTask() {
    const t = title.trim();
    if (!t) return;
    const next: Task[] = [
      { id: newId(), title: t, done: false, starred: false, createdAt: Date.now() },
      ...tasks,
    ];
    setTasks(next);
    setTitle("");
    onEvent("task_added", {
      taskTitle: t,
      tasksRemaining: next.filter((x) => !x.done).length,
      tasksCompleted: next.filter((x) => x.done).length,
    });
  }

  function toggle(id: string) {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const willComplete = !target.done;
    const next = tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));

    if (willComplete) {
      // Capture where the task sits right now (before it reorders) so the
      // confetti bursts from the task itself, not the top of the list.
      const el = itemRefs.current.get(id);
      const section = sectionRef.current;
      if (el && section) {
        const li = el.getBoundingClientRect();
        const sec = section.getBoundingClientRect();
        setBurstPos({
          top: li.top - sec.top + li.height / 2,
          left: li.left - sec.left + li.width / 2,
        });
      }
      setBurst((b) => b + 1);
      if (soundOn) playChime();
      const allDone = next.length > 0 && next.every((t) => t.done);
      onEvent(allDone ? "all_tasks_done" : "task_completed", {
        taskTitle: target.title,
        tasksRemaining: next.filter((t) => !t.done).length,
        tasksCompleted: next.filter((t) => t.done).length,
      });
    }

    setTasks(next);
  }

  function remove(id: string) {
    setTasks(tasks.filter((t) => t.id !== id));
  }

  function toggleStar(id: string) {
    setTasks(
      tasks.map((t) => (t.id === id ? { ...t, starred: !t.starred } : t)),
    );
  }

  function startEdit(t: Task) {
    setEditingId(t.id);
    setEditingText(t.title);
  }

  function commitEdit() {
    const text = editingText.trim();
    if (editingId && text) {
      setTasks(
        tasks.map((t) => (t.id === editingId ? { ...t, title: text } : t)),
      );
    }
    setEditingId(null);
    setEditingText("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingText("");
  }

  // Focus + select the inline editor when editing starts.
  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  // FLIP: when the list reorders (e.g. a completed task sliding to the bottom),
  // glide each item from its previous position to its new one. Invert every
  // moved item first, force a single reflow, then play them together so the
  // motion is smooth (no per-item reflow jank).
  useBrowserLayoutEffect(() => {
    const refs = itemRefs.current;
    const newRects = new Map<string, DOMRect>();
    refs.forEach((el, id) => newRects.set(id, el.getBoundingClientRect()));

    const moved: HTMLLIElement[] = [];
    refs.forEach((el, id) => {
      const prev = prevRects.current.get(id);
      const next = newRects.get(id);
      if (!prev || !next) return;
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (!dx && !dy) return;
      el.style.transition = "none";
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      moved.push(el);
    });

    if (moved.length) {
      void document.body.offsetHeight; // commit the inverted positions
      for (const el of moved) {
        el.style.transition = "transform 320ms cubic-bezier(0.2, 0, 0, 1)";
        el.style.transform = "";
      }
    }

    prevRects.current = newRects;
  }, [orderSig]);

  const renderTask = (t: Task) => (
    <li
      key={t.id}
      ref={(el) => {
        const m = itemRefs.current;
        if (el) m.set(t.id, el);
        else m.delete(t.id);
      }}
      className={`group flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors ${
        t.starred && !t.done
          ? "bg-amber-100 ring-1 ring-amber-300"
          : "bg-amber-50/60"
      }`}
    >
      <button
        onClick={() => toggle(t.id)}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-xs transition-colors ${
          t.done
            ? "border-amber-400 bg-amber-400 text-white"
            : "border-amber-300 bg-white text-transparent hover:border-amber-400"
        }`}
        aria-label={t.done ? "Mark not done" : "Mark done"}
      >
        ✓
      </button>
      {editingId === t.id ? (
        <input
          ref={inputRef}
          value={editingText}
          onChange={(e) => setEditingText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitEdit();
            else if (e.key === "Escape") cancelEdit();
          }}
          onBlur={commitEdit}
          className="min-w-0 flex-1 rounded-lg border border-amber-300 bg-white px-2 py-1 text-sm text-stone-700 outline-none focus:border-amber-400"
        />
      ) : (
        <span
          onDoubleClick={() => startEdit(t)}
          className={`flex-1 cursor-text text-sm ${
            t.done ? "text-stone-400 line-through" : "text-stone-700"
          }`}
        >
          {t.title}
        </span>
      )}
      {editingId !== t.id && (
        <button
          onClick={() => startEdit(t)}
          className="shrink-0 text-stone-300 opacity-0 transition-opacity hover:text-stone-500 group-hover:opacity-100"
          aria-label="Edit task"
          title="Edit"
        >
          ✎
        </button>
      )}
      <button
        onClick={() => remove(t.id)}
        className="shrink-0 text-stone-300 opacity-0 transition-opacity hover:text-stone-500 group-hover:opacity-100"
        aria-label="Delete task"
      >
        ✕
      </button>
      <button
        onClick={() => toggleStar(t.id)}
        className={`shrink-0 rounded-full p-1 text-2xl leading-none transition-colors hover:bg-amber-100 ${
          t.starred ? "text-amber-400" : "text-stone-300 hover:text-amber-500"
        }`}
        aria-label={t.starred ? "Unstar task" : "Star task"}
        title={t.starred ? "Unstar" : "Star — pin to top"}
      >
        {t.starred ? "★" : "☆"}
      </button>
    </li>
  );

  return (
    <section
      ref={sectionRef}
      className="relative rounded-3xl border border-amber-200 bg-white/80 p-6 shadow-sm backdrop-blur"
    >
      {burst > 0 && burstPos && (
        <Confetti key={burst} top={burstPos.top} left={burstPos.left} />
      )}

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-wide text-stone-500">
          Tasks{" "}
          <span className="ml-1 font-normal normal-case text-stone-400">
            {completed}/{tasks.length}
          </span>
        </h2>
        <button
          onClick={() => setSoundOn(!soundOn)}
          className="rounded-full bg-amber-100 px-2.5 py-1 text-xs text-amber-700 transition-colors hover:bg-amber-200"
          title={soundOn ? "Sound on" : "Sound off"}
        >
          {soundOn ? "🔔 On" : "🔕 Off"}
        </button>
      </div>

      <div className="mb-4 flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") addTask();
          }}
          placeholder="What are you working on?"
          className="min-w-0 flex-1 rounded-full border border-amber-200 bg-white px-4 py-2 text-sm text-stone-700 outline-none focus:border-amber-400"
        />
        <button
          onClick={addTask}
          className="shrink-0 rounded-full bg-amber-500 px-4 py-2 text-sm text-white transition-colors hover:bg-amber-600"
        >
          Add
        </button>
      </div>

      <ul className="flex flex-col gap-2">
        {tasks.length === 0 && (
          <li className="py-6 text-center text-sm text-stone-400">
            No tasks yet — add one and your Shiba will cheer you on. 🐕
          </li>
        )}
        {active.map(renderTask)}

        {done.length > 0 && (
          <li key="completed-header" className="mt-1">
            <button
              onClick={() => setShowCompleted((o) => !o)}
              aria-expanded={showCompleted}
              className="flex w-full items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-medium text-stone-500 transition-colors hover:bg-amber-50"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`transition-transform duration-200 ${
                  showCompleted ? "rotate-90" : ""
                }`}
                aria-hidden="true"
              >
                <path d="M9 6l6 6-6 6" />
              </svg>
              Completed ({done.length})
            </button>
          </li>
        )}

        {showCompleted && done.map(renderTask)}
      </ul>
    </section>
  );
}

function Confetti({ top, left }: { top: number; left: number }) {
  const pieces = Array.from({ length: 24 });
  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
      style={{ top, left }}
    >
      {pieces.map((_, i) => {
        const dx = (Math.random() * 2 - 1) * 90;
        const dy = -(20 + Math.random() * 60);
        const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        return (
          <span
            key={i}
            className="confetti-piece"
            style={
              {
                background: color,
                "--dx": `${dx}px`,
                "--dy": `${dy}px`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
