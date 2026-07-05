"use client";

import type { Theme } from "@/types";
import { THEMES, THEME_ORDER } from "@/lib/themes";

export default function ThemePicker({
  theme,
  onChange,
}: {
  theme: Theme;
  onChange: (t: Theme) => void;
}) {
  return (
    <div className="flex gap-2">
      {THEME_ORDER.map((id) => {
        const def = THEMES[id];
        const selected = id === theme;
        return (
          <button
            key={id}
            type="button"
            title={def.label}
            aria-label={def.label}
            aria-pressed={selected}
            onClick={() => onChange(id)}
            style={{ backgroundColor: def.swatch }}
            className={`h-8 w-8 rounded-lg transition-all ${
              selected
                ? "outline outline-2 outline-offset-2 outline-stone-500 shadow-sm"
                : "outline outline-1 outline-offset-1 outline-stone-200 hover:outline-stone-400"
            }`}
          />
        );
      })}
    </div>
  );
}
