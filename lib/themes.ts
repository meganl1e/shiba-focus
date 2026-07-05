import type { Theme } from "@/types";

export interface ThemeDef {
  label: string;
  /** Swatch color shown in the picker square. */
  swatch: string;
  /** CSS custom property values applied to <html data-theme="...">. */
  bgFrom: string;
  bgMid: string;
  bgTo: string;
  /** Title text color — chosen for good contrast against the gradient. */
  title: string;
}

export const THEMES: Record<Theme, ThemeDef> = {
  rose: {
    label: "Rose",
    swatch: "#fda4af",
    bgFrom: "#fff1f2",
    bgMid: "#ffe4e6",
    bgTo: "#fecdd3",
    title: "#9f1239",
  },
  peach: {
    label: "Peach",
    swatch: "#fb923c",
    bgFrom: "#fff7ed",
    bgMid: "#ffedd5",
    bgTo: "#fde4cf",
    title: "#92400e",
  },
  butter: {
    label: "Butter",
    swatch: "#fde047",
    bgFrom: "#fefce8",
    bgMid: "#fef9c3",
    bgTo: "#fef08a",
    title: "#713f12",
  },
  sage: {
    label: "Sage",
    swatch: "#86efac",
    bgFrom: "#f0fdf4",
    bgMid: "#dcfce7",
    bgTo: "#bbf7d0",
    title: "#14532d",
  },
  sky: {
    label: "Sky",
    swatch: "#7dd3fc",
    bgFrom: "#f0f9ff",
    bgMid: "#e0f2fe",
    bgTo: "#bae6fd",
    title: "#0c4a6e",
  },
  lavender: {
    label: "Lavender",
    swatch: "#c4b5fd",
    bgFrom: "#faf5ff",
    bgMid: "#f3e8ff",
    bgTo: "#e9d5ff",
    title: "#4c1d95",
  },
};

/** Rainbow order for display in the picker. */
export const THEME_ORDER: Theme[] = [
  "rose",
  "peach",
  "butter",
  "sage",
  "sky",
  "lavender",
];
