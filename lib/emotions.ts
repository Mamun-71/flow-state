import type { Emotion } from "@/lib/database.types";

/** The emotions a daily note can carry. Shared by Notes, the weekly review and search. */
export const EMOTION_GROUPS = ["Happy", "Love", "Islamic", "Hard days"] as const;

export const EMOTIONS: { value: Emotion; label: string; emoji: string; group: (typeof EMOTION_GROUPS)[number] }[] = [
  // Happy and strong
  { value: "joy", label: "Joy", emoji: "😄", group: "Happy" },
  { value: "victory", label: "Victory", emoji: "🏆", group: "Happy" },
  { value: "proud", label: "Proud", emoji: "💪", group: "Happy" },
  { value: "excited", label: "Excited", emoji: "🤩", group: "Happy" },
  { value: "grateful", label: "Grateful", emoji: "🌸", group: "Happy" },
  { value: "hopeful", label: "Hopeful", emoji: "🌱", group: "Happy" },
  { value: "calm", label: "Calm", emoji: "😌", group: "Happy" },
  // Love
  { value: "love", label: "Love", emoji: "❤️", group: "Love" },
  { value: "in_love", label: "In love", emoji: "😍", group: "Love" },
  { value: "missing", label: "Missing someone", emoji: "🥺", group: "Love" },
  { value: "heartbreak", label: "Heartbreak", emoji: "💔", group: "Love" },
  // Islamic
  { value: "islamic", label: "Islamic", emoji: "🤲", group: "Islamic" },
  { value: "alhamdulillah", label: "Alhamdulillah", emoji: "🕋", group: "Islamic" },
  { value: "masjid", label: "Masjid", emoji: "🕌", group: "Islamic" },
  { value: "dhikr", label: "Dhikr", emoji: "📿", group: "Islamic" },
  { value: "quran", label: "Quran", emoji: "📖", group: "Islamic" },
  { value: "ramadan", label: "Ramadan", emoji: "🌙", group: "Islamic" },
  // Hard days
  { value: "sad", label: "Sad", emoji: "😔", group: "Hard days" },
  { value: "sorrow", label: "Sorrow", emoji: "😢", group: "Hard days" },
  { value: "lonely", label: "Lonely", emoji: "😞", group: "Hard days" },
  { value: "anxious", label: "Anxious", emoji: "😟", group: "Hard days" },
  { value: "stressed", label: "Stressed", emoji: "😩", group: "Hard days" },
  { value: "angry", label: "Angry", emoji: "😠", group: "Hard days" },
  { value: "tired", label: "Tired", emoji: "😴", group: "Hard days" },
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

/** The emotions the database allows before supabase/011_job_post_no_emotions.sql. */
export const FIRST_EMOTIONS: ReadonlySet<string> = new Set(["joy", "love", "islamic", "grateful", "calm", "hopeful", "sad", "sorrow", "anxious", "angry", "tired"]);
