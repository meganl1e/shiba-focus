"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CompanionContext, CompanionEvent, Task } from "@/types";
import { useLocalStorage } from "@/lib/useLocalStorage";

type Notify = (event: CompanionEvent, ctx?: Partial<CompanionContext>) => void;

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

export default function TaskList({ onEvent, soundOn }: { onEvent: Notify; soundOn: boolean }) {
  const [tasks, setTasks] = useLocalStorage<Task[]>("shiba.tasks", []);
  const [title, setTitle] = useState("");
  const [burst, setBurst] = useState(0);
  const [burstPos, setBurstPos] = useState<{ top: number; left: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [showCompleted, setShowCompleted] = useState(true);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropIdx, setDropIdx] = useState(0);
  const [dragHeight, setDragHeight] = useState(36);
  const [clearConfirm, setClearConfirm] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const sectionRef = useRef<HTMLElement>(null);

  // All drag state is in refs so the always-mounted pointer effect never goes stale.
  const pendingDragRef = useRef<string | null>(null);
  const dragStartX = useRef(0);
  const dragStartY = useRef(0);
  const dragIdRef = useRef<string | null>(null);
  const dropIdxRef = useRef(0);
  // Floating drag card refs — position updated directly in onMove for zero-latency tracking.
  const floatRef = useRef<HTMLDivElement>(null);
  const grabOffsetYRef = useRef(0);
  const lastPointerYRef = useRef(0);
  const dragGeomRef = useRef<{ left: number; width: number; height: number } | null>(null);
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const setTasksRef = useRef(setTasks);
  setTasksRef.current = setTasks;

  const remaining = tasks.filter((t) => !t.done).length;
  const completed = tasks.length - remaining;

  const active = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);

  // Dragged task floats with cursor; list shows the other tasks + an invisible spacer.
  type DisplayItem = { type: "task"; task: Task } | { type: "placeholder" };
  let displayActive: DisplayItem[];
  if (dragId) {
    const minus = active.filter((t) => t.id !== dragId);
    displayActive = [
      ...minus.slice(0, dropIdx).map((t): DisplayItem => ({ type: "task", task: t })),
      { type: "placeholder" },
      ...minus.slice(dropIdx).map((t): DisplayItem => ({ type: "task", task: t })),
    ];
  } else {
    displayActive = active.map((t): DisplayItem => ({ type: "task", task: t }));
  }

  const dragTask = dragId ? (active.find((t) => t.id === dragId) ?? null) : null;

  // Encodes visual order + drag position so FLIP fires on every dropIdx tick during drag.
  const displaySig =
    tasks.map((t) => t.id).join("|") + (dragId ? `|${dragId}@${dropIdx}` : "");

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
    const next = tasks.map((t) =>
      t.id === id
        ? { ...t, done: !t.done, completedAt: willComplete ? Date.now() : undefined }
        : t,
    );

    if (willComplete) {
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
    setTasks(tasks.map((t) => (t.id === id ? { ...t, starred: !t.starred } : t)));
  }

  function startEdit(t: Task) {
    setEditingId(t.id);
    setEditingText(t.title);
  }

  function commitEdit() {
    const text = editingText.trim();
    if (editingId && text) {
      setTasks(tasks.map((t) => (t.id === editingId ? { ...t, title: text } : t)));
    }
    setEditingId(null);
    setEditingText("");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingText("");
  }

  function clearDone() {
    setTasks(tasks.filter((t) => !t.done));
    setClearConfirm(false);
  }

  function formatCompletedAt(ts: number): string {
    const d = new Date(ts);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return "today";
    if (d.toDateString() === yesterday.toDateString()) return "yesterday";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  // ---- pointer-based drag (mounted once; all live state accessed via refs) ----
  useEffect(() => {
    function onMove(e: PointerEvent) {
      lastPointerYRef.current = e.clientY;
      if (!pendingDragRef.current) return;

      // Activate once the pointer moves more than 5 px (avoids turning clicks into drags).
      if (!dragIdRef.current) {
        const dx = e.clientX - dragStartX.current;
        const dy = e.clientY - dragStartY.current;
        if (dx * dx + dy * dy < 25) return;

        const taskId = pendingDragRef.current;

        // Capture the item's geometry before React removes it from the list.
        const el = itemRefs.current.get(taskId);
        if (el) {
          const r = el.getBoundingClientRect();
          dragGeomRef.current = { left: r.left, width: r.width, height: r.height };
          grabOffsetYRef.current = dragStartY.current - r.top;
          setDragHeight(r.height);
        }

        const activeTasks = tasksRef.current.filter((t) => !t.done);
        const idx = activeTasks.findIndex((t) => t.id === taskId);
        dropIdxRef.current = idx > -1 ? idx : 0;
        dragIdRef.current = taskId;

        setDragId(taskId);
        setDropIdx(dropIdxRef.current);
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
      }

      // Float card tracks the cursor directly — no React setState, zero latency.
      if (floatRef.current) {
        floatRef.current.style.top = `${e.clientY - grabOffsetYRef.current}px`;
      }

      // Recompute drop insertion index: insert before the first task whose center
      // is below the cursor, or at the end if the cursor is past all tasks.
      const activeTasks = tasksRef.current.filter((t) => !t.done);
      const minus = activeTasks.filter((t) => t.id !== dragIdRef.current);
      let newIdx = minus.length;
      for (let i = 0; i < minus.length; i++) {
        const el = itemRefs.current.get(minus[i].id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (e.clientY < r.top + r.height / 2) { newIdx = i; break; }
      }
      if (newIdx !== dropIdxRef.current) {
        dropIdxRef.current = newIdx;
        setDropIdx(newIdx);
      }
    }

    function onUp() {
      if (dragIdRef.current) {
        const cur = tasksRef.current;
        const activeTasks = cur.filter((t) => !t.done);
        const doneTasks = cur.filter((t) => t.done);
        const dragged = activeTasks.find((t) => t.id === dragIdRef.current);
        const minus = activeTasks.filter((t) => t.id !== dragIdRef.current);
        if (dragged) {
          const di = dropIdxRef.current;
          setTasksRef.current([...minus.slice(0, di), dragged, ...minus.slice(di), ...doneTasks]);
        }
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
      pendingDragRef.current = null;
      dragIdRef.current = null;
      setDragId(null);
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []); // runs once; live values come from refs

  // FLIP: glide items from their current visual positions to their new layout positions.
  // Snapshots the current visual state first (handles mid-animation interrupts correctly)
  // so rapid dropIdx changes during drag always animate from wherever items visually are.
  useBrowserLayoutEffect(() => {
    const refs = itemRefs.current;
    const container = sectionRef.current;
    const cRect = container?.getBoundingClientRect();
    const cTop = cRect?.top ?? 0;
    const cLeft = cRect?.left ?? 0;

    // Step 1: snapshot current visual positions (may include in-progress transforms).
    const currentRects = new Map<string, { top: number; left: number }>();
    refs.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      currentRects.set(id, { top: r.top - cTop, left: r.left - cLeft });
    });

    // Step 2: clear any in-progress animations so the DOM reflects true layout.
    refs.forEach((el) => {
      el.style.transition = "none";
      el.style.transform = "";
    });

    // Step 3: snapshot true layout positions (getBoundingClientRect forces reflow).
    const newRects = new Map<string, { top: number; left: number }>();
    refs.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      newRects.set(id, { top: r.top - cTop, left: r.left - cLeft });
    });

    // Step 4: apply inverse transforms so items appear at their old visual positions.
    const moved: HTMLLIElement[] = [];
    refs.forEach((el, id) => {
      const prev = currentRects.get(id);
      const next = newRects.get(id);
      if (!prev || !next) return;
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (!dx && !dy) return;
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      moved.push(el);
    });

    if (moved.length) {
      void document.body.offsetHeight;
      for (const el of moved) {
        el.style.transition = "transform 220ms cubic-bezier(0.2, 0, 0, 1)";
        el.style.transform = "";
      }
    }
  }, [displaySig]);

  // Position the float card the first frame it appears (before paint, so no flash).
  useBrowserLayoutEffect(() => {
    if (!dragId || !floatRef.current || !dragGeomRef.current) return;
    const g = dragGeomRef.current;
    floatRef.current.style.left = `${g.left}px`;
    floatRef.current.style.width = `${g.width}px`;
    floatRef.current.style.top = `${lastPointerYRef.current - grabOffsetYRef.current}px`;
  }, [dragId]);

  const renderTask = (t: Task) => (
    <li
      key={t.id}
      ref={(el) => {
        const m = itemRefs.current;
        if (el) m.set(t.id, el);
        else m.delete(t.id);
      }}
      onPointerDown={
        !t.done
          ? (e) => {
              const target = e.target as HTMLElement;
              if (target.closest("button") || target.closest("input")) return;
              pendingDragRef.current = t.id;
              dragStartX.current = e.clientX;
              dragStartY.current = e.clientY;
            }
          : undefined
      }
      className={`group flex items-center gap-3 rounded-2xl px-3 py-2 transition-colors ${
        t.starred && !t.done ? "bg-[var(--accent-light)] ring-1 ring-[var(--accent-border)]" : "bg-[var(--accent-light)]/60"
      } ${!t.done ? "cursor-grab" : ""}`}
    >
      {!t.done && (
        <span
          className="shrink-0 cursor-grab select-none text-stone-400 opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing"
          aria-hidden="true"
        >
          <DragHandle />
        </span>
      )}
      <button
        onClick={() => toggle(t.id)}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-xs transition-colors ${
          t.done
            ? "border-[var(--accent-muted)] bg-[var(--accent-muted)] text-white"
            : "border-[var(--accent-border)] bg-white text-transparent hover:border-[var(--accent-muted)]"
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
          className="min-w-0 flex-1 rounded-lg border border-[var(--accent-border)] bg-white px-2 py-1 text-sm text-stone-700 outline-none focus:border-[var(--accent-muted)]"
        />
      ) : (
        <div className="flex min-w-0 flex-1 items-center">
          <span
            onDoubleClick={() => !t.done && startEdit(t)}
            className={`text-sm ${t.done ? "cursor-default text-stone-400" : "cursor-text text-stone-700"}`}
          >
            {t.title}
            {t.done && t.completedAt && (
              <span className="ml-2 text-xs text-stone-400 opacity-0 transition-opacity group-hover:opacity-100">
                · done {formatCompletedAt(t.completedAt)}
              </span>
            )}
          </span>
        </div>
      )}
      <div className="flex shrink-0 items-center gap-1">
        <button
          onClick={() => remove(t.id)}
          className="rounded-full p-1.5 text-base leading-none text-stone-400 opacity-0 transition-opacity hover:text-stone-600 group-hover:opacity-100"
          aria-label="Delete task"
        >
          ✕
        </button>
        {editingId !== t.id && !t.done && (
          <button
            onClick={() => startEdit(t)}
            className="rounded-full p-1.5 text-base leading-none text-stone-400 opacity-0 transition-opacity hover:text-stone-600 group-hover:opacity-100"
            aria-label="Edit task"
            title="Edit"
          >
            ✎
          </button>
        )}
        {!t.done && (
          <button
            onClick={() => toggleStar(t.id)}
            className={`rounded-full p-1.5 transition-colors hover:bg-[var(--accent-light)] ${
              t.starred
                ? "text-[var(--accent-muted)]"
                : "text-stone-400 opacity-0 hover:text-[var(--accent)] group-hover:opacity-100"
            }`}
            aria-label={t.starred ? "Unstar task" : "Star task"}
            title={t.starred ? "Unstar" : "Star"}
          >
            <StarIcon filled={!!t.starred} />
          </button>
        )}
      </div>
    </li>
  );

  return (
    <section
      ref={sectionRef}
      className="relative rounded-3xl border border-[var(--accent-border)] bg-white/80 p-6 shadow-sm backdrop-blur"
    >
      {burst > 0 && burstPos && (
        <Confetti key={burst} top={burstPos.top} left={burstPos.left} />
      )}

      <div className="mb-3">
        <h2 className="text-sm font-medium uppercase tracking-wide text-stone-500">
          Tasks{" "}
          <span className="ml-1 font-normal normal-case text-stone-400">
            {completed}/{tasks.length}
          </span>
        </h2>
      </div>

      <div className="mb-4 flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") addTask(); }}
          placeholder="What are you working on?"
          className="min-w-0 flex-1 rounded-full border border-[var(--accent-border)] bg-white px-4 py-2 text-sm text-stone-700 outline-none focus:border-[var(--accent-muted)]"
        />
        <button
          onClick={addTask}
          className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2 text-sm text-white transition-colors hover:bg-[var(--accent-dark)]"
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

        {displayActive.map((item) =>
          item.type === "placeholder" ? (
            <li
              key="drag-placeholder"
              style={{ height: dragHeight }}
              aria-hidden="true"
            />
          ) : (
            renderTask(item.task)
          ),
        )}

        {done.length > 0 && (
          <li key="completed-header" className="mt-1">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowCompleted((o) => !o)}
                aria-expanded={showCompleted}
                className="flex flex-1 items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-medium text-stone-500 transition-colors hover:bg-[var(--accent-light)]"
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
                  className={`transition-transform duration-200 ${showCompleted ? "rotate-90" : ""}`}
                  aria-hidden="true"
                >
                  <path d="M9 6l6 6-6 6" />
                </svg>
                Completed ({done.length})
              </button>
              {clearConfirm ? (
                <span className="flex items-center gap-1.5">
                  <span className="text-xs text-stone-500">Remove {done.length}?</span>
                  <button
                    onClick={clearDone}
                    className="rounded-full bg-rose-100 px-2.5 py-1 text-xs text-rose-600 transition-colors hover:bg-rose-200"
                  >
                    Clear
                  </button>
                  <button
                    onClick={() => setClearConfirm(false)}
                    className="rounded-full bg-stone-100 px-2.5 py-1 text-xs text-stone-500 transition-colors hover:bg-stone-200"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <button
                  onClick={() => setClearConfirm(true)}
                  className="rounded-full px-2.5 py-1 text-xs text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-500"
                >
                  Clear all
                </button>
              )}
            </div>
          </li>
        )}

        {showCompleted && done.map(renderTask)}
      </ul>

      {/* Float card: renders the dragged task following the cursor, via portal so
          position:fixed isn't broken by backdrop-filter on the parent section. */}
      {dragTask &&
        createPortal(
          <div
            ref={floatRef}
            className={`pointer-events-none fixed z-50 flex items-center gap-3 rounded-2xl px-3 py-2 shadow-2xl ring-2 ring-[var(--accent-border)] ${
              dragTask.starred ? "bg-[var(--accent-light)]" : "bg-white"
            }`}
            style={{ top: 0, left: 0, width: 0 }}
          >
            <span className="shrink-0 select-none text-stone-400" aria-hidden="true">
              <DragHandle />
            </span>
            <span className="flex-1 truncate text-sm text-stone-700">{dragTask.title}</span>
            {dragTask.starred && (
              <span className="shrink-0 text-[var(--accent-muted)]">
                <StarIcon filled />
              </span>
            )}
          </div>,
          document.body,
        )}
    </section>
  );
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <polygon points="12,3 14.94,7.95 20.56,9.22 16.76,13.55 17.29,19.28 12,17 6.71,19.28 7.24,13.55 3.44,9.22 9.06,7.95" />
    </svg>
  );
}

function DragHandle() {
  return (
    <svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" aria-hidden="true">
      <circle cx="3" cy="2.5" r="1.3" />
      <circle cx="7" cy="2.5" r="1.3" />
      <circle cx="3" cy="7" r="1.3" />
      <circle cx="7" cy="7" r="1.3" />
      <circle cx="3" cy="11.5" r="1.3" />
      <circle cx="7" cy="11.5" r="1.3" />
    </svg>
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
