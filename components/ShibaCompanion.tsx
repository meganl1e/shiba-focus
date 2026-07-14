"use client";

import { useEffect, useRef, useState } from "react";
import type { Expression, Coat } from "@/types";
import { getFrames, SPRITE_SIZE, FRAME_MS, bobOffset } from "@/lib/shibaSprites";

const SCALE = 3;
const CANVAS_W = SPRITE_SIZE * SCALE;    // 96px
const MAX_BOB_PX = 3 * SCALE;            // 9px headroom for upward bobs
const CANVAS_H = CANVAS_W + MAX_BOB_PX;  // 105px
const WALK_SPEED = 45; // canvas px / second
const BUBBLE_HEADROOM = 96; // reserved space above the dog for the speech bubble
const STAGE_H = CANVAS_H + BUBBLE_HEADROOM; // band height: dog at bottom, bubble above

export default function ShibaCompanion({
  expression,
  message,
  thinking = false,
  coat,
  name,
  onPet,
}: {
  expression: Expression;
  message: string | null;
  thinking?: boolean;
  coat: Coat;
  name: string;
  onPet?: () => void;
}) {
  type Behavior = "wandering" | "resting" | "sniffing";

  const stageRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const messageRef = useRef(message);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const reducedRef = useRef(false);
  const mobileRef = useRef(false);
  const widthRef = useRef(0);
  const behaviorRef = useRef<Behavior>("wandering");
  const behaviorStartRef = useRef(0);
  const behaviorEndRef = useRef(Infinity);
  const [frameIndex, setFrameIndex] = useState(0);
  const [petBurst, setPetBurst] = useState(0); // bump to replay the heart burst

  function handlePet() {
    setPetBurst((b) => b + 1);
    onPet?.();
  }

  useEffect(() => { messageRef.current = message; }, [message]);
  useEffect(() => setFrameIndex(0), [expression, coat]);

  // Track the stage band's width so the dog turns around at its edges (not the
  // viewport's). Measure immediately so the first frame has a real width.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => { widthRef.current = el.clientWidth; };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sprite animation frames
  useEffect(() => {
    const frames = getFrames(coat, expression);
    const id = setInterval(
      () => setFrameIndex((i) => (i + 1) % frames.length),
      FRAME_MS[expression],
    );
    return () => clearInterval(id);
  }, [expression, coat]);

  // Track the pointer globally so we can tell when it's over the (moving) dog.
  // This works even as he walks under a still cursor — plain :hover /
  // pointerenter wouldn't fire in that case.
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointerRef.current = { x: e.clientX, y: e.clientY };
    };
    const clear = () => { pointerRef.current = null; };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", clear);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", clear);
      window.removeEventListener("blur", clear);
    };
  }, []);

  // Honor the OS "reduce motion" preference — the RAF loop reads this ref to
  // pause the dog's wandering (he stays put but is still pettable).
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedRef.current = mq.matches;
    const onChange = () => { reducedRef.current = mq.matches; };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // On phones, keep the whole companion (including its speech bubble) inside
  // the stage. Desktop preserves the existing full-width wandering behavior.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = () => { mobileRef.current = mq.matches; };
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Walking — RAF loop, direct DOM writes so React re-renders stay minimal
  useEffect(() => {
    let x = (widthRef.current || CANVAS_W) / 2;
    let dir: 1 | -1 = 1;
    let last = performance.now();
    let rafId: number;

    // Behavior durations (ms) and weights.
    function pickBehavior(now: number) {
      const roll = Math.random();
      let next: "wandering" | "resting" | "sniffing";
      let duration: number;
      if (roll < 0.5)      { next = "wandering"; duration = 10000 + Math.random() * 10000; }
      else if (roll < 0.8) { next = "resting";   duration =  6000 + Math.random() *  6000; }
      else                 { next = "sniffing";   duration =  3000 + Math.random() *  3000; }
      behaviorRef.current      = next;
      behaviorStartRef.current = now;
      behaviorEndRef.current   = now + duration;
    }

    const step = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05); // cap to avoid jump after tab focus
      last = now;

      // Advance behavior state machine.
      if (now >= behaviorEndRef.current) pickBehavior(now);

      // Hit-test the pointer against the dog's live position each frame, so he
      // stops even when he walks under a motionless cursor. Drives the warm
      // hover glow too.
      let over = false;
      const btn = buttonRef.current;
      if (btn) {
        const p = pointerRef.current;
        if (p) {
          const r = btn.getBoundingClientRect();
          over =
            p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
        }
        btn.classList.toggle("pet-glow-on", over);
      }

      // Movement and sniff bob — suppressed while speaking, hovered, or reduced motion.
      const behavior = behaviorRef.current;
      let sniffY = 0;
      if (!messageRef.current && !over && !reducedRef.current) {
        if (behavior === "wandering") {
          x += dir * WALK_SPEED * dt;
          const mobilePadding = 16;
          const minX = mobileRef.current ? mobilePadding : 0;
          const companionWidth = mobileRef.current
            ? (containerRef.current?.offsetWidth ?? CANVAS_W)
            : CANVAS_W;
          const maxX = Math.max(minX, widthRef.current - companionWidth - minX);
          if (x <= minX) { x = minX; dir = 1; }
          else if (x >= maxX) { x = maxX; dir = -1; }
        } else if (behavior === "sniffing") {
          // Gentle forward dip: sine wave, 0.6 Hz, ±2px
          const t = (now - behaviorStartRef.current) / 1000;
          sniffY = Math.round(Math.sin(t * Math.PI * 2 * 0.6) * 2);
        }
        // resting: no movement, no bob
      }

      if (containerRef.current) {
        containerRef.current.style.left = `${x}px`;
        containerRef.current.style.transform = sniffY ? `translateY(${sniffY}px)` : "";
      }
      if (canvasRef.current) canvasRef.current.style.transform = `scaleX(${dir})`;

      rafId = requestAnimationFrame(step);
    };

    // Position before first paint to avoid left:auto flash
    if (containerRef.current) containerRef.current.style.left = `${x}px`;
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Paint sprite frame to canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    const frames = getFrames(coat, expression);
    const buf = frames[frameIndex % frames.length];
    const bob = bobOffset(expression, frameIndex) * SCALE;

    const off = document.createElement("canvas");
    off.width = SPRITE_SIZE;
    off.height = SPRITE_SIZE;
    const offCtx = off.getContext("2d")!;
    const imageData = offCtx.createImageData(SPRITE_SIZE, SPRITE_SIZE);
    imageData.data.set(buf);
    offCtx.putImageData(imageData, 0, 0);

    ctx.drawImage(off, 0, MAX_BOB_PX + bob, CANVAS_W, CANVAS_W);
  }, [expression, frameIndex, coat]);

  return (
    <div
      ref={stageRef}
      className="relative w-full overflow-hidden md:overflow-visible"
      style={{ height: STAGE_H }}
    >
      <div
        ref={containerRef}
        className="absolute bottom-0 flex flex-col items-center"
      >
        <SpeechBubble message={message} thinking={thinking} />
        <button
          type="button"
          ref={buttonRef}
          onClick={handlePet}
          aria-label={`Pet ${name}, your Shiba companion`}
          className="cursor-paw pet-glow relative rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-border)]"
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className="[image-rendering:pixelated]"
            style={{ width: CANVAS_W, height: CANVAS_H }}
            aria-hidden="true"
          />
          {petBurst > 0 && <Hearts key={petBurst} />}
        </button>
        <span className="mt-1 max-w-[120px] truncate text-center text-xs text-stone-500">
          {name}
        </span>
      </div>
    </div>
  );
}

function SpeechBubble({
  message,
  thinking,
}: {
  message: string | null;
  thinking: boolean;
}) {
  const show = thinking || !!message;

  return (
    <div
      className={`relative mb-2 w-48 rounded-2xl border border-[var(--accent-border)] bg-white px-3 py-2 text-center text-xs leading-snug text-stone-700 shadow-sm transition-all duration-300 ${
        show ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"
      }`}
    >
      {thinking ? <ThinkingDots /> : message}
      <span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-[var(--accent-border)] bg-white" />
    </div>
  );
}

function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-1 py-0.5">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="h-1 w-1 animate-bounce rounded-full bg-[var(--accent-muted)]"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
    </span>
  );
}

// A fixed fan-out (dx, dy in px) so the hearts drift to distinct spots without
// impure per-render randomness; the emoji cycles through warm tones.
const PET_HEARTS: { emoji: string; dx: number; dy: number }[] = [
  { emoji: "🧡", dx: -30, dy: -62 },
  { emoji: "💛", dx: 28, dy: -68 },
  { emoji: "🤎", dx: -12, dy: -50 },
  { emoji: "🧡", dx: 16, dy: -54 },
  { emoji: "💛", dx: 0, dy: -74 },
  { emoji: "🤎", dx: -2, dy: -42 },
];

/** A little burst of floating hearts when the Shiba is petted. */
function Hearts() {
  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-10 -translate-x-1/2">
      {PET_HEARTS.map(({ emoji, dx, dy }, i) => (
        <span
          key={i}
          className="pet-heart"
          style={
            {
              "--dx": `${dx}px`,
              "--dy": `${dy}px`,
              animationDelay: `${i * 45}ms`,
            } as React.CSSProperties
          }
        >
          {emoji}
        </span>
      ))}
    </div>
  );
}
