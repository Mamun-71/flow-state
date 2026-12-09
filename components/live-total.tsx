"use client";

import { useLiveTotals } from "@/components/timer-provider";
import { formatMinutes } from "@/lib/time";

/** This week's study time, live from the shared clock (hours and minutes). */
export function LiveWeekTotal() {
  const { week } = useLiveTotals();
  return <>{formatMinutes(Math.floor(week / 60))}</>;
}
