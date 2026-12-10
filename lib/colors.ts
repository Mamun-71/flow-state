/**
 * Category colors: a categorical palette validated for color-vision deficiency
 * (adjacent-pair ΔE ≥ 8). New categories take the next unused slot in this order.
 */
export const CATEGORY_COLORS = [
  { hex: "#2a78d6", name: "Blue" },
  { hex: "#eb6834", name: "Orange" },
  { hex: "#1baf7a", name: "Aqua" },
  { hex: "#eda100", name: "Yellow" },
  { hex: "#e87ba4", name: "Pink" },
  { hex: "#008300", name: "Green" },
  { hex: "#4a3aa7", name: "Violet" },
  { hex: "#e34948", name: "Red" },
] as const;

export function nextCategoryColor(used: (string | null)[]): string {
  const taken = new Set(used.map((c) => c?.toLowerCase()));
  return (CATEGORY_COLORS.find((c) => !taken.has(c.hex)) ?? CATEGORY_COLORS[used.length % CATEGORY_COLORS.length]).hex;
}

/** Dark ink or white, whichever reads better on this background colour (WCAG luminance). */
export function readableOn(hex: string | null | undefined): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) return "#ffffff";
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast against white vs. against the app's ink (#1d2b4c, luminance ≈ 0.025).
  return (1.05 / (lum + 0.05)) >= ((lum + 0.05) / 0.075) ? "#ffffff" : "#1d2b4c";
}
