"use client";

// Dev-only review page for the production 64×64 Shiba frames.

import { useEffect, useRef, useState } from "react";
import { COATS, FRAME_MS, getFrames, getWalkFrames, SPRITE_SIZE, WALK_FRAME_MS } from "@/lib/shibaSprites";
import type { Coat, Expression } from "@/types";

const SCALE = 3;
const SIZE = SPRITE_SIZE * SCALE;
const EXPRESSIONS: Expression[] = ["idle", "focused", "happy", "celebrating", "sleepy"];

function SpriteCanvas({ buf, label }: { buf: Uint8ClampedArray; label: string }) {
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
    const imageData = offCtx.createImageData(SPRITE_SIZE, SPRITE_SIZE);
    imageData.data.set(buf);
    offCtx.putImageData(imageData, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(off, 0, 0, SIZE, SIZE);
  }, [buf]);

  return (
    <div className="flex flex-col items-center gap-1">
      <canvas ref={ref} width={SIZE} height={SIZE} className="rounded border border-stone-200 [image-rendering:pixelated]" aria-hidden="true" />
      <span className="text-[11px] text-stone-500">{label}</span>
    </div>
  );
}

function AnimatedCanvas({ frames, ms, label }: { frames: Uint8ClampedArray[]; ms: number; label: string }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIndex((value) => (value + 1) % frames.length), ms);
    return () => clearInterval(id);
  }, [frames, ms]);
  return <SpriteCanvas buf={frames[index]} label={label} />;
}

export default function PreviewPage() {
  return (
    <main className="min-h-screen bg-stone-50 p-8">
      <h1 className="mb-1 text-xl font-semibold text-stone-700">Owned Shiba production preview</h1>
      <p className="mb-8 text-sm text-stone-500">
        Review the 64×64 production idle, walk, expression, and coat frames before further changes.
      </p>

      {COATS.map(({ id, label }: { id: Coat; label: string }) => (
        <section key={id} className="mb-10">
          <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-stone-400">{label} coat</h2>
          <div className="flex flex-wrap items-end gap-6">
            <AnimatedCanvas frames={getFrames(id, "idle")} ms={FRAME_MS.idle} label="idle loop" />
            <AnimatedCanvas frames={getWalkFrames(id)} ms={WALK_FRAME_MS} label="walk loop" />
            {EXPRESSIONS.map((expression) => (
              <SpriteCanvas key={expression} buf={getFrames(id, expression)[0]} label={expression} />
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
