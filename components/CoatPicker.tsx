"use client";

import { useEffect, useRef } from "react";
import type { Coat } from "@/types";
import { getFrames, COATS, SPRITE_SIZE } from "@/lib/shibaSprites";

const THUMB_SCALE = 2;
const THUMB = SPRITE_SIZE * THUMB_SCALE; // 64px

export default function CoatPicker({
  coat,
  onChange,
}: {
  coat: Coat;
  onChange: (c: Coat) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Coat color" className="flex gap-3 items-center justify-center">
      {COATS.map(({ id, label }) => (
        <CoatButton
          key={id}
          id={id}
          label={label}
          active={coat === id}
          onSelect={() => onChange(id)}
        />
      ))}
    </div>
  );
}

function CoatButton({
  id,
  label,
  active,
  onSelect,
}: {
  id: Coat;
  label: string;
  active: boolean;
  onSelect: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, THUMB, THUMB);

    const buf = getFrames(id, "idle")[0];
    const off = document.createElement("canvas");
    off.width = SPRITE_SIZE;
    off.height = SPRITE_SIZE;
    const offCtx = off.getContext("2d")!;
    const imageData = offCtx.createImageData(SPRITE_SIZE, SPRITE_SIZE);
    imageData.data.set(buf);
    offCtx.putImageData(imageData, 0, 0);
    ctx.drawImage(off, 0, 0, THUMB, THUMB);
  }, [id]);

  return (
    <button
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className={`flex flex-col items-center gap-1 rounded-lg p-1.5 transition-all ${
        active ? "ring-2 ring-[var(--accent-muted)] bg-[var(--accent-light)]" : "hover:bg-stone-100"
      }`}
    >
      <canvas
        ref={canvasRef}
        width={THUMB}
        height={THUMB}
        className="[image-rendering:pixelated]"
        style={{ width: THUMB, height: THUMB }}
        aria-hidden="true"
      />
      <span className="text-xs text-stone-600 font-medium">{label}</span>
    </button>
  );
}
