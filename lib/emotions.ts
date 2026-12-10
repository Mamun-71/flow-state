import type { Emotion } from "@/lib/database.types";

/** The emotions a daily note can carry. Shared by Notes, the weekly review and search. */
export const EMOTIONS: { value: Emotion; label: string; emoji: string }[] = [
  { value: "joy", label: "Joy", emoji: "😄" },
  { value: "love", label: "Love", emoji: "❤️" },
  { value: "islamic", label: "Islamic", emoji: "🤲" },
  { value: "grateful", label: "Grateful", emoji: "🌸" },
  { value: "calm", label: "Calm", emoji: "😌" },
  { value: "hopeful", label: "Hopeful", emoji: "🌱" },
  { value: "sad", label: "Sad", emoji: "😔" },
  { value: "sorrow", label: "Sorrow", emoji: "😢" },
  { value: "anxious", label: "Anxious", emoji: "😟" },
  { value: "angry", label: "Angry", emoji: "😠" },
  { value: "tired", label: "Tired", emoji: "😴" },
];

export const EMOTION_VALUES = EMOTIONS.map((e) => e.value) as [Emotion, ...Emotion[]];

/** How an old 1–5 mood reads as an emotion (the same mapping 010_habit_kinds_emotions.sql uses). */
const FROM_MOOD: Record<number, Emotion> = { 5: "joy", 4: "joy", 3: "calm", 2: "sad", 1: "sorrow" };

export function emotionStyle(value: string | null | undefined) {
  return EMOTIONS.find((e) => e.value === value);
}

/** A note's emotion: the one picked, or the one its old mood maps to. */
export function emotionOf(note: { emotion?: string | null; mood?: number | null }) {
  return emotionStyle(note.emotion ?? (note.mood ? FROM_MOOD[note.mood] : null));
}

/** The emotion felt most often (ties go to the most recent), or undefined. */
export function mostFelt(values: (string | null | undefined)[]) {
  const count = new Map<string, number>();
  let best: string | undefined;
  for (const v of values) {
    if (!v) continue;
    const n = (count.get(v) ?? 0) + 1;
    count.set(v, n);
    if (!best || n >= (count.get(best) ?? 0)) best = v;
  }
  return emotionStyle(best);
}
