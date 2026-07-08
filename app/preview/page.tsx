"use client";

// Dev-only preview page — review tail-wag frames before wiring into the animation.
// Visit http://localhost:3000/preview while the dev server is running.

import { useEffect, useRef, useState } from "react";
import { buildWagFrame, getFrames, SPRITE_SIZE } from "@/lib/shibaSprites";
import type { Coat } from "@/types";

const SCALE = 6;
const SIZE = SPRITE_SIZE * SCALE;
const COATS: Coat[] = ["red", "cream", "black"];

function SpriteCanvas({
  buf,
  label,
}: {
  buf: Uint8ClampedArray;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;

    const off = document.createElement("canvas");
    off.width = SPRITE_SIZE;
    off.height = SPRITE_SIZE;
    const offCtx = off.getContext("2d")!;
    const img = offCtx.createImageData(SPRITE_SIZE, SPRITE_SIZE);
    img.data.set(buf);
    offCtx.putImageData(img, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(off, 0, 0, SIZE, SIZE);
  }, [buf]);

  return (
    <div className="flex flex-col items-center gap-1">
      <canvas
        ref={ref}
        width={SIZE}
        height={SIZE}
        style={{ width: SIZE, height: SIZE, imageRendering: "pixelated" }}
        className="rounded border border-stone-200"
      />
      <span className="text-[11px] text-stone-500">{label}</span>
    </div>
  );
}

function AnimatedCanvas({ frames, fps = 4 }: { frames: Uint8ClampedArray[]; fps?: number }) {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIdx((i) => (i + 1) % frames.length), 1000 / fps);
    return () => clearInterval(id);
  }, [frames, fps]);
  return <SpriteCanvas buf={frames[idx]} label="animated" />;
}

export default function PreviewPage() {
  return (
    <main className="min-h-screen bg-stone-50 p-8">
      <h1 className="mb-1 text-xl font-semibold text-stone-700">Tail-wag preview</h1>
      <p className="mb-8 text-sm text-stone-500">
        Compare the two wag frames against the normal idle frame for each coat. Approve before
        wiring into the animation.
      </p>

      {COATS.map((coat) => {
        const idleFrames = getFrames(coat, "idle");
        const wag0 = buildWagFrame(coat, 0); // tail raised
        const wag1 = buildWagFrame(coat, 1); // tail lowered
        const cycleFrames = [idleFrames[0], wag0, idleFrames[0], wag1];

        return (
          <section key={coat} className="mb-10">
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-stone-400">
              {coat} coat
            </h2>
            <div className="flex flex-wrap items-end gap-6">
              <SpriteCanvas buf={idleFrames[0]} label="idle (current)" />
              <SpriteCanvas buf={idleFrames[3]} label="blink (current)" />
              <div className="mx-2 h-full w-px self-stretch bg-stone-200" />
              <SpriteCanvas buf={wag0} label="wag — tail up" />
              <SpriteCanvas buf={wag1} label="wag — tail down" />
              <div className="mx-2 h-full w-px self-stretch bg-stone-200" />
              <AnimatedCanvas frames={cycleFrames} fps={3} />
            </div>
          </section>
        );
      })}

      <p className="mt-4 text-xs text-stone-400">
        If the wag looks good, let me know and I&apos;ll wire it into the idle animation cycle.
        If you want adjustments, describe what looks off.
      </p>
    </main>
  );
}
