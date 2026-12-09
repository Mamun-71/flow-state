"use client";

import { useNow, useTimer } from "@/components/timer-provider";
import { formatDuration } from "@/lib/time";

/**
 * A total from the server that keeps counting while a timer runs: adds the time
 * since the server worked it out (or since the timer started, if later).
 */
export function LiveTotal({ base, computedAt }: { base: number; computedAt: number }) {
  const { running } = useTimer();
  const now = useNow();
  if (!running) return <>{formatDuration(base)}</>;
  const from = Math.max(computedAt, Date.parse(running.startedAt));
  return <>{formatDuration(base + Math.max(0, (now - from) / 1000))}</>;
}
