/** The five moods a daily note can carry. Shared by Notes and the weekly review. */
export const MOOD_STYLES = [
  { value: 1, label: "Rough", color: "text-rose-500", bg: "bg-rose-500" },
  { value: 2, label: "Low", color: "text-orange-500", bg: "bg-orange-500" },
  { value: 3, label: "Okay", color: "text-amber-500", bg: "bg-amber-500" },
  { value: 4, label: "Good", color: "text-lime-600 dark:text-lime-400", bg: "bg-lime-500" },
  { value: 5, label: "Great", color: "text-emerald-500", bg: "bg-emerald-500" },
] as const;

export const moodStyle = (value: number | null | undefined) => MOOD_STYLES.find((m) => m.value === value);
