"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { CompanionContext, CompanionEvent, Subtask, Task } from "@/types";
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

/** Grow a textarea to fit its content (no scrollbar, no fixed height). */
function autoGrow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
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

export default function TaskList({
  onEvent,
  onUncomplete,
  soundOn,
}: {
  onEvent: Notify;
  /** Called when a completed item is un-checked, so the stats can be decremented. */
  onUncomplete: () => void;
  soundOn: boolean;
}) {
  const [tasks, setTasks] = useLocalStorage<Task[]>("shiba.tasks", []);
  const [title, setTitle] = useState("");
  const [burst, setBurst] = useState(0);
  const [burstPos, setBurstPos] = useState<{ top: number; left: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [showCompleted, setShowCompleted] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editingSubText, setEditingSubText] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropIdx, setDropIdx] = useState(0);
  const [dragHeight, setDragHeight] = useState(36);
  const [clearConfirm, setClearConfirm] = useState(false);
  // Subtask drag-reorder mirrors the task-level drag: the row lifts into a floating
  // card that follows the cursor, leaving a placeholder gap while the rest reflow.
  const [subDragId, setSubDragId] = useState<string | null>(null);
  const [subDragTaskId, setSubDragTaskId] = useState<string | null>(null);
  const [subDropIdx, setSubDropIdx] = useState(0);
  const [subDragHeight, setSubDragHeight] = useState(28);

  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const sectionRef = useRef<HTMLElement>(null);

  // Subtask drag refs — all live drag state lives here so the once-mounted pointer
  // effect never goes stale (same pattern as the task drag above).
  const subItemRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const subPendingRef = useRef<string | null>(null);
  const subDragIdRef = useRef<string | null>(null);
  const subDragTaskIdRef = useRef<string | null>(null);
  const subDragStartXRef = useRef(0);
  const subDragStartYRef = useRef(0);
  const subDropIdxRef = useRef(0);
  const subFloatRef = useRef<HTMLDivElement>(null);
  const subGrabOffsetYRef = useRef(0);
  const subLastPointerYRef = useRef(0);
  const subDragGeomRef = useRef<{ left: number; width: number; height: number } | null>(null);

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
  // Set after a real drag so the click that browsers fire on pointerup doesn't toggle expand.
  const clickSuppressRef = useRef(false);
  // Long-press-to-rename on touch (double-click remains for mouse).
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const setTasksRef = useRef(setTasks);
  setTasksRef.current = setTasks;

  const LONG_PRESS_MS = 450;
  const LONG_PRESS_MOVE_PX2 = 64; // 8px²

  function clearLongPress() {
    if (longPressTimerRef.current !== null) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  }

  /** Touch/pen: hold to rename. Mouse: no-op here (double-click handles it). */
  function titleRenamePointerProps(onRename: () => void) {
    return {
      onDoubleClick: onRename,
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === "mouse") return;
        clearLongPress();
        longPressOriginRef.current = { x: e.clientX, y: e.clientY };
        longPressTimerRef.current = setTimeout(() => {
          longPressTimerRef.current = null;
          longPressOriginRef.current = null;
          // Don't let the still-down pointer turn into a drag after rename opens.
          pendingDragRef.current = null;
          subPendingRef.current = null;
          clickSuppressRef.current = true;
          onRename();
        }, LONG_PRESS_MS);
      },
      onPointerMove: (e: React.PointerEvent) => {
        const o = longPressOriginRef.current;
        if (!o || longPressTimerRef.current === null) return;
        const dx = e.clientX - o.x;
        const dy = e.clientY - o.y;
        if (dx * dx + dy * dy > LONG_PRESS_MOVE_PX2) clearLongPress();
      },
      onPointerUp: clearLongPress,
      onPointerCancel: clearLongPress,
      onContextMenu: (e: React.MouseEvent) => {
        e.preventDefault();
      },
    };
  }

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

  // Subtask order of open tasks + drag position — drives the subtask FLIP effect.
  const expandedSubSig = tasks
    .filter((t) => expandedIds.has(t.id))
    .map((t) => `${t.id}:${(t.subtasks ?? []).map((s) => s.id).join(",")}`)
    .join("|");
  const subDisplaySig =
    expandedSubSig + (subDragId ? `|${subDragId}@${subDropIdx}` : "");

  // The subtask currently floating with the cursor (drives the drag card).
  const subDragTaskObj = subDragTaskId ? tasks.find((t) => t.id === subDragTaskId) : null;
  const subDragSub =
    subDragId && subDragTaskObj
      ? ((subDragTaskObj.subtasks ?? []).find((s) => s.id === subDragId) ?? null)
      : null;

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
      setExpandedIds((cur) => {
        if (!cur.has(id)) return cur;
        const nextIds = new Set(cur);
        nextIds.delete(id);
        return nextIds;
      });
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
    } else {
      onUncomplete();
    }

    setTasks(next);
  }

  function remove(id: string) {
    setTasks(tasks.filter((t) => t.id !== id));
    setExpandedIds((cur) => {
      if (!cur.has(id)) return cur;
      const next = new Set(cur);
      next.delete(id);
      return next;
    });
    setSubtaskDrafts((cur) => {
      if (!(id in cur)) return cur;
      const { [id]: _, ...rest } = cur;
      return rest;
    });
  }

  /** Shallow-merge a patch into one task. */
  function updateTask(id: string, patch: Partial<Task>) {
    setTasks(tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }

  /** Replace one task's subtask array via a mapper (missing array reads as []). */
  function updateSubtasks(taskId: string, fn: (subs: Subtask[]) => Subtask[]) {
    setTasks(
      tasks.map((t) => (t.id === taskId ? { ...t, subtasks: fn(t.subtasks ?? []) } : t)),
    );
  }

  function toggleStar(id: string) {
    const t = tasks.find((x) => x.id === id);
    if (t) updateTask(id, { starred: !t.starred });
  }

  function startEdit(t: Task) {
    setEditingId(t.id);
    setEditingText(t.title);
  }

  function commitEdit() {
    const text = editingText.trim();
    if (editingId && text) updateTask(editingId, { title: text });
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

  function toggleExpand(id: string) {
    setExpandedIds((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setEditingSubId(null);
  }

  function setNotes(taskId: string, text: string) {
    updateTask(taskId, { notes: text });
  }

  function addSubtask(taskId: string) {
    const text = (subtaskDrafts[taskId] ?? "").trim();
    if (!text) return;
    const sub: Subtask = { id: newId(), title: text, done: false };
    updateSubtasks(taskId, (subs) => [...subs, sub]);
    setSubtaskDrafts((cur) => ({ ...cur, [taskId]: "" }));
  }

  function toggleSubtask(taskId: string, subId: string) {
    const sub = tasks.find((t) => t.id === taskId)?.subtasks?.find((s) => s.id === subId);
    const willComplete = sub ? !sub.done : false;

    updateSubtasks(taskId, (subs) =>
      subs.map((s) => (s.id === subId ? { ...s, done: !s.done } : s)),
    );

    // Finishing a subtask behaves just like finishing a task: confetti + chime,
    // and the Shiba reacts + it counts toward the stats.
    if (willComplete) {
      const el = subItemRefs.current.get(subId);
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
      onEvent("task_completed", {
        taskTitle: sub?.title,
        tasksRemaining: tasks.filter((t) => !t.done).length,
        tasksCompleted: tasks.filter((t) => t.done).length,
      });
    } else {
      onUncomplete();
    }
  }

  function removeSubtask(taskId: string, subId: string) {
    updateSubtasks(taskId, (subs) => subs.filter((s) => s.id !== subId));
  }

  function startEditSub(sub: Subtask) {
    setEditingSubId(sub.id);
    setEditingSubText(sub.title);
  }

  function commitEditSub(taskId: string) {
    const text = editingSubText.trim();
    if (editingSubId && text) {
      updateSubtasks(taskId, (subs) =>
        subs.map((s) => (s.id === editingSubId ? { ...s, title: text } : s)),
      );
    }
    setEditingSubId(null);
    setEditingSubText("");
  }

  function cancelEditSub() {
    setEditingSubId(null);
    setEditingSubText("");
  }

  // ---- subtask drag-reorder (same pattern as main tasks: arm on the row) ----
  function onSubPointerDown(e: React.PointerEvent, taskId: string, subId: string) {
    // Let the checkbox / delete / rename input work normally; drag from the rest of the row.
    if ((e.target as HTMLElement).closest("button, input, textarea")) return;
    e.stopPropagation();
    subPendingRef.current = subId;
    subDragTaskIdRef.current = taskId;
    subDragStartXRef.current = e.clientX;
    subDragStartYRef.current = e.clientY;
  }

  // While a subtask is being dragged, keep selection suppressed (cursor is set in onMove).
  useEffect(() => {
    if (!subDragId) return;
    document.body.style.userSelect = "none";
    return () => {
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, [subDragId]);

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

  useEffect(() => () => clearLongPress(), []);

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

        if (longPressTimerRef.current !== null) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        longPressOriginRef.current = null;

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
        clickSuppressRef.current = true;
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

  // ---- subtask drag (mounted once; mirrors the task drag, scoped to one task) ----
  useEffect(() => {
    function onMove(e: PointerEvent) {
      subLastPointerYRef.current = e.clientY;
      if (!subPendingRef.current) return;

      // Activate once the pointer moves more than 5 px (so clicks stay clicks).
      if (!subDragIdRef.current) {
        const dx = e.clientX - subDragStartXRef.current;
        const dy = e.clientY - subDragStartYRef.current;
        if (dx * dx + dy * dy < 25) return;

        const subId = subPendingRef.current;
        const taskId = subDragTaskIdRef.current;

        // Capture the row's geometry before React swaps it for the placeholder.
        const el = subItemRefs.current.get(subId);
        if (el) {
          const r = el.getBoundingClientRect();
          subDragGeomRef.current = { left: r.left, width: r.width, height: r.height };
          subGrabOffsetYRef.current = subDragStartYRef.current - r.top;
          setSubDragHeight(r.height);
        }

        const subs = tasksRef.current.find((t) => t.id === taskId)?.subtasks ?? [];
        const idx = subs.findIndex((s) => s.id === subId);
        subDropIdxRef.current = idx > -1 ? idx : 0;
        subDragIdRef.current = subId;

        if (longPressTimerRef.current !== null) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        longPressOriginRef.current = null;

        setSubDragId(subId);
        setSubDragTaskId(taskId);
        setSubDropIdx(subDropIdxRef.current);
        document.body.style.cursor = "grabbing";
        document.body.style.userSelect = "none";
      }

      // Float card follows the cursor directly — no setState, zero latency.
      if (subFloatRef.current) {
        subFloatRef.current.style.top = `${e.clientY - subGrabOffsetYRef.current}px`;
      }

      const taskId = subDragTaskIdRef.current;
      const subs = tasksRef.current.find((t) => t.id === taskId)?.subtasks ?? [];
      const minus = subs.filter((s) => s.id !== subDragIdRef.current);
      let newIdx = minus.length;
      for (let i = 0; i < minus.length; i++) {
        const el = subItemRefs.current.get(minus[i].id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (e.clientY < r.top + r.height / 2) { newIdx = i; break; }
      }
      if (newIdx !== subDropIdxRef.current) {
        subDropIdxRef.current = newIdx;
        setSubDropIdx(newIdx);
      }
    }

    function onUp() {
      if (subDragIdRef.current) {
        const taskId = subDragTaskIdRef.current;
        const cur = tasksRef.current;
        const subs = cur.find((t) => t.id === taskId)?.subtasks ?? [];
        const dragged = subs.find((s) => s.id === subDragIdRef.current);
        const minus = subs.filter((s) => s.id !== subDragIdRef.current);
        if (dragged && taskId) {
          const di = subDropIdxRef.current;
          const nextSubs = [...minus.slice(0, di), dragged, ...minus.slice(di)];
          setTasksRef.current(
            cur.map((t) => (t.id === taskId ? { ...t, subtasks: nextSubs } : t)),
          );
        }
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      }
      subPendingRef.current = null;
      subDragIdRef.current = null;
      setSubDragId(null);
      setSubDragTaskId(null);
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

  // FLIP for subtask reorder — same snapshot/invert dance as the task FLIP above,
  // scoped to the open task's subtask rows.
  useBrowserLayoutEffect(() => {
    const refs = subItemRefs.current;
    const currentRects = new Map<string, { top: number; left: number }>();
    refs.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      currentRects.set(id, { top: r.top, left: r.left });
    });
    refs.forEach((el) => {
      el.style.transition = "none";
      el.style.transform = "";
    });
    const newRects = new Map<string, { top: number; left: number }>();
    refs.forEach((el, id) => {
      const r = el.getBoundingClientRect();
      newRects.set(id, { top: r.top, left: r.left });
    });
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
  }, [subDisplaySig]);

  // Position the subtask float card the first frame it appears (before paint).
  useBrowserLayoutEffect(() => {
    if (!subDragId || !subFloatRef.current || !subDragGeomRef.current) return;
    const g = subDragGeomRef.current;
    subFloatRef.current.style.left = `${g.left}px`;
    subFloatRef.current.style.width = `${g.width}px`;
    subFloatRef.current.style.top = `${subLastPointerYRef.current - subGrabOffsetYRef.current}px`;
  }, [subDragId]);

  /** One subtask row. `readOnly` (completed parent) drops the toggle/edit/delete
   *  controls and shows the title statically. */
  const renderSubtask = (taskId: string, s: Subtask, readOnly: boolean) => (
    <li
      key={s.id}
      ref={
        readOnly
          ? undefined
          : (el) => {
              const m = subItemRefs.current;
              if (el) m.set(s.id, el);
              else m.delete(s.id);
            }
      }
      onPointerDown={readOnly ? undefined : (e) => onSubPointerDown(e, taskId, s.id)}
      className={`flex items-center gap-2 rounded-md ${
        readOnly ? "" : "group/sub cursor-grab"
      }`}
    >
      <CheckCircle
        done={s.done}
        onClick={readOnly ? undefined : () => toggleSubtask(taskId, s.id)}
        label={s.done ? "Mark subtask not done" : "Mark subtask done"}
      />
      {!readOnly && editingSubId === s.id ? (
        <input
          autoFocus
          value={editingSubText}
          onChange={(e) => setEditingSubText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commitEditSub(taskId);
            else if (e.key === "Escape") cancelEditSub();
          }}
          onBlur={() => commitEditSub(taskId)}
          className="min-w-0 flex-1 rounded-md border border-[var(--accent-border)] bg-white px-1.5 py-0.5 text-base text-stone-700 outline-none focus:border-[var(--accent-muted)] sm:text-sm"
        />
      ) : (
        <div className="min-w-0 flex-1">
          <span
            data-sub-title
            {...(readOnly ? {} : titleRenamePointerProps(() => startEditSub(s)))}
            className={`inline-block max-w-full touch-manipulation select-none break-words [overflow-wrap:anywhere] text-sm ${
              s.done
                ? "cursor-default text-stone-400 line-through"
                : readOnly
                  ? "text-stone-500"
                  : "cursor-text text-stone-700"
            }`}
          >
            {s.title}
          </span>
        </div>
      )}
      {!readOnly && (
        <button
          onClick={() => removeSubtask(taskId, s.id)}
          className="shrink-0 rounded-full p-1 text-sm leading-none text-stone-400 opacity-100 transition-opacity hover:text-stone-600 md:opacity-0 md:group-hover/sub:opacity-100"
          aria-label="Delete subtask"
        >
          ✕
        </button>
      )}
    </li>
  );

  const renderTask = (t: Task) => {
    const subs = t.subtasks ?? [];
    const subDone = subs.filter((s) => s.done).length;
    const hasDetail = subs.length > 0 || !!t.notes?.trim();
    // Completed tasks can expand too, but only to view their detail (read-only).
    const canExpand = !t.done || hasDetail;
    const isExpanded = expandedIds.has(t.id) && canExpand;

    // While a subtask of this task is dragging, drop it from the list and show a gap.
    const subDragging = subDragId !== null && subDragTaskId === t.id;
    const subMinus = subDragging ? subs.filter((s) => s.id !== subDragId) : subs;

    return (
    <li
      key={t.id}
      ref={(el) => {
        const m = itemRefs.current;
        if (el) m.set(t.id, el);
        else m.delete(t.id);
      }}
      className={`group flex flex-col rounded-2xl px-3 py-2 transition-colors ${
        t.starred && !t.done ? "bg-[var(--accent-light)] ring-1 ring-[var(--accent-border)]" : "bg-[var(--accent-light)]/60"
      }`}
    >
      {/* Drag only from the main row — not notes/subtasks — so subtask reorder works. */}
      <div
        className={`flex w-full items-center gap-3 ${
          !t.done ? "cursor-grab" : canExpand ? "cursor-pointer" : ""
        }`}
        onPointerDown={
          !t.done
            ? (e) => {
                const target = e.target as HTMLElement;
                if (
                  target.closest("button") ||
                  target.closest("input") ||
                  target.closest("textarea")
                )
                  return;
                pendingDragRef.current = t.id;
                dragStartX.current = e.clientX;
                dragStartY.current = e.clientY;
              }
            : undefined
        }
        onClick={(e) => {
          if (!canExpand) return;
          if (clickSuppressRef.current) {
            clickSuppressRef.current = false;
            return;
          }
          const el = e.target as HTMLElement;
          if (el.closest("button, input, textarea, [data-task-title]")) return;
          toggleExpand(t.id);
        }}
      >
      <CheckCircle
        done={t.done}
        size="md"
        onClick={() => toggle(t.id)}
        label={t.done ? "Mark not done" : "Mark done"}
      />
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
          className="min-w-0 flex-1 rounded-lg border border-[var(--accent-border)] bg-white px-2 py-1 text-base text-stone-700 outline-none focus:border-[var(--accent-muted)] sm:text-sm"
        />
      ) : (
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span
            data-task-title
            {...(!t.done ? titleRenamePointerProps(() => startEdit(t)) : {})}
            className={`min-w-0 max-w-full touch-manipulation select-none break-words [overflow-wrap:anywhere] text-sm ${
              t.done ? "cursor-default text-stone-400" : "cursor-text text-stone-700"
            }`}
          >
            {t.title}
            {t.done && t.completedAt && (
              <span className="ml-2 text-xs text-stone-400 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                · done {formatCompletedAt(t.completedAt)}
              </span>
            )}
          </span>
          {!t.done && subs.length > 0 && (
            <span
              className={`shrink-0 text-xs tabular-nums ${
                subDone === subs.length
                  ? "text-[var(--accent-muted)]"
                  : "text-stone-400"
              }`}
              title={`${subDone} of ${subs.length} subtasks done`}
            >
              {subDone}/{subs.length}
            </span>
          )}
        </div>
      )}
      <div className="flex shrink-0 items-center gap-1">
        <button
          onClick={() => remove(t.id)}
          className="rounded-full p-1.5 text-base leading-none text-stone-400 opacity-100 transition-opacity hover:text-stone-600 md:opacity-0 md:group-hover:opacity-100"
          aria-label="Delete task"
        >
          ✕
        </button>
        {!t.done && (
          <button
            onClick={() => toggleStar(t.id)}
            className={`rounded-full p-1.5 transition-colors hover:bg-[var(--accent-light)] ${
              t.starred
                ? "text-[var(--accent-muted)]"
                : "text-stone-400 opacity-100 hover:text-[var(--accent)] md:opacity-0 md:group-hover:opacity-100"
            }`}
            aria-label={t.starred ? "Unstar task" : "Star task"}
            title={t.starred ? "Unstar" : "Star"}
          >
            <StarIcon filled={!!t.starred} />
          </button>
        )}
      </div>
      </div>

      {canExpand && (
        <div
          className={`grid transition-[grid-template-rows] duration-300 ease-out ${
            isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          }`}
        >
          <div className="overflow-hidden">
            <div
              inert={!isExpanded}
              className={`flex flex-col gap-2 pt-2 pl-7 pr-1 transition-opacity duration-200 ${
                isExpanded ? "opacity-100" : "opacity-0"
              }`}
            >
          {t.done ? (
            <>
              {t.notes?.trim() && (
                <p className="whitespace-pre-wrap text-sm text-stone-500">{t.notes}</p>
              )}
              {subs.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {subs.map((s) => renderSubtask(t.id, s, true))}
                </ul>
              )}
            </>
          ) : (
          <>
          <textarea
            ref={(el) => autoGrow(el)}
            value={t.notes ?? ""}
            onChange={(e) => {
              setNotes(t.id, e.target.value);
              autoGrow(e.target);
            }}
            placeholder="Notes…"
            rows={2}
            className="w-full resize-none overflow-hidden rounded-lg border border-[var(--accent-border)] bg-white px-2 py-1 text-base text-stone-700 outline-none focus:border-[var(--accent-muted)] sm:text-sm"
          />

          {subs.length > 0 && (
            <ul className="flex flex-col gap-1">
              {subDragging
                ? [
                    ...subMinus
                      .slice(0, subDropIdx)
                      .map((s) => renderSubtask(t.id, s, false)),
                    <li
                      key="sub-placeholder"
                      style={{ height: subDragHeight }}
                      aria-hidden="true"
                    />,
                    ...subMinus
                      .slice(subDropIdx)
                      .map((s) => renderSubtask(t.id, s, false)),
                  ]
                : subs.map((s) => renderSubtask(t.id, s, false))}
            </ul>
          )}

          <div className="flex items-center gap-2">
            <span className="text-stone-400" aria-hidden="true">
              +
            </span>
            <input
              value={subtaskDrafts[t.id] ?? ""}
              onChange={(e) =>
                setSubtaskDrafts((cur) => ({ ...cur, [t.id]: e.target.value }))
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") addSubtask(t.id);
              }}
              placeholder="Add subtask"
              className="min-w-0 flex-1 rounded-md border border-transparent bg-white/70 px-1.5 py-0.5 text-base text-stone-700 outline-none focus:border-[var(--accent-border)] sm:text-sm"
            />
            <button
              onClick={() => addSubtask(t.id)}
              className="shrink-0 rounded-full bg-[var(--accent)] px-3 py-1 text-xs text-white transition-colors hover:bg-[var(--accent-dark)]"
            >
              Add
            </button>
          </div>
          </>
          )}
            </div>
          </div>
        </div>
      )}
    </li>
    );
  };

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
          className="min-w-0 flex-1 rounded-full border border-[var(--accent-border)] bg-white px-4 py-2 text-base text-stone-700 outline-none focus:border-[var(--accent-muted)] sm:text-sm"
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
                <Chevron open={showCompleted} size={16} />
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
            <span className="flex-1 truncate text-sm text-stone-700">{dragTask.title}</span>
            {dragTask.starred && (
              <span className="shrink-0 text-[var(--accent-muted)]">
                <StarIcon filled />
              </span>
            )}
          </div>,
          document.body,
        )}

      {/* Float card for a dragged subtask — same portal trick as the task card. */}
      {subDragSub &&
        createPortal(
          <div
            ref={subFloatRef}
            className="pointer-events-none fixed z-50 flex items-center gap-2 rounded-lg bg-white px-2 py-1 shadow-xl ring-1 ring-[var(--accent-border)]"
            style={{ top: 0, left: 0, width: 0 }}
          >
            <CheckCircle done={subDragSub.done} />
            <span className="flex-1 truncate text-sm text-stone-700">
              {subDragSub.title}
            </span>
          </div>,
          document.body,
        )}
    </section>
  );
}

/** Round check indicator. Renders a <button> when `onClick` is given, else a
 *  read-only <span>. `md` is the task checkbox size; default `sm` is for subtasks. */
function CheckCircle({
  done,
  size = "sm",
  onClick,
  label,
}: {
  done: boolean;
  size?: "sm" | "md";
  onClick?: () => void;
  label?: string;
}) {
  const dims = size === "md" ? "h-5 w-5 text-xs" : "h-4 w-4 text-[10px]";
  const base = `flex ${dims} shrink-0 items-center justify-center rounded-full border-2 transition-colors`;
  const color = done
    ? "border-[var(--accent-muted)] bg-[var(--accent-muted)] text-white"
    : "border-[var(--accent-border)] bg-white text-transparent";
  const hover = onClick && !done ? " hover:border-[var(--accent-muted)]" : "";
  if (!onClick) {
    return (
      <span className={`${base} ${color}`} aria-hidden="true">
        ✓
      </span>
    );
  }
  return (
    <button onClick={onClick} className={`${base} ${color}${hover}`} aria-label={label}>
      ✓
    </button>
  );
}

/** Right-pointing chevron that rotates to point down when `open`. */
function Chevron({ open, size = 14 }: { open: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`transition-transform duration-200 ${open ? "rotate-90" : ""}`}
      aria-hidden="true"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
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
