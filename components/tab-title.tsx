"use client";

import { useEffect } from "react";
import { useLiveTotals, useTimer } from "@/components/timer-provider";
import { formatDuration } from "@/lib/time";

/**
 * While a timer runs, the browser tab shows today's total studied (all tasks), with a
 * dot that blinks each second: "● 1h 12m 02s today".
 */
export function TabTitle() {
  const { running } = useTimer();
  const { today } = useLiveTotals();
  const title = running ? `${Math.floor(today) % 2 === 0 ? "●" : "○"} ${formatDuration(today)} today` : null;

  useEffect(() => {
    if (!title) return;
    const original = document.title;
    document.title = title;
    return () => {
      document.title = original;
    };
  }, [title]);

  return null;
}
