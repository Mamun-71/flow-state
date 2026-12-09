"use client";

import { useNow, useTimer } from "@/components/timer-provider";
import { formatMinutes } from "@/lib/time";

/**
 * A total from the server that keeps counting (by the minute) while a timer runs: adds the time
 * since the server worked it out (or since the timer started, if later).
 */
export function LiveTotal({ base, computedAt }: { base: number; computedAt: number }) {
  const { running } = useTimer();
  const now = useNow();
  if (!running) return <>{hm(base)}</>;
  const from = Math.max(computedAt, Date.parse(running.startedAt));
  return <>{hm(base + Math.max(0, (now - from) / 1000))}</>;
}

/** Hours and minutes only ("23h 40m"); seconds are shown on Studied today alone. */
function hm(seconds: number) {
  return formatMinutes(Math.floor(seconds / 60));
}
