"use client";

import { useNow, useTimer } from "@/components/timer-provider";
import { dayOf, dayStart } from "@/lib/dates";

/** Seconds since `startedAt`, ticking every second (server clock). */
export function useElapsed(startedAt: string | null | undefined): number {
  const now = useNow();
  if (!startedAt) return 0;
  return Math.max(0, (now - Date.parse(startedAt)) / 1000);
}

/** Total tracked seconds for a task, including a live running session. */
export function useTaskSeconds(taskId: string, trackedSeconds: number): { seconds: number; running: boolean } {
  const { running, frozen } = useTimer();
  const isRunning = running?.task.id === taskId;
  const live = useElapsed(isRunning ? running.startedAt : null);
  return { seconds: trackedSeconds + (frozen[taskId] ?? 0) + live, running: isRunning };
}

/**
 * The running task's time today only: its finished sessions today plus the live
 * session from today's midnight on. Resets by itself when the day changes.
 */
export function useRunningTodaySeconds(): number {
  const { running } = useTimer();
  const now = useNow();
  if (!running) return 0;
  const day = dayOf(now);
  const from = Math.max(Date.parse(running.startedAt), dayStart(day).getTime());
  const earlier = running.todayDate === day ? running.todaySeconds : 0;
  return earlier + Math.max(0, (now - from) / 1000);
}
