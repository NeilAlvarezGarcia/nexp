// The colors a category can have. A category stores the key, so the shades
// can be tuned here without touching saved data. They are ordered so that
// categories created one after another get clearly different colors.
export const CATEGORY_COLORS = {
  blue: "#3b7dd8",
  orange: "#f08a5d",
  teal: "#1f9d8a",
  pink: "#d6569a",
  yellow: "#e0a11b",
  violet: "#7c5cd6",
  green: "#4caf6a",
  red: "#e0465f",
  cyan: "#2aa7c9",
  lime: "#8fb339",
  brown: "#a9745b",
  slate: "#7a8699",
} as const;

export type CategoryColor = keyof typeof CATEGORY_COLORS;

export const COLOR_KEYS = Object.keys(CATEGORY_COLORS) as CategoryColor[];
