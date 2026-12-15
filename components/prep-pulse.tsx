import { TodayLedger } from "@/components/today-ledger";
import type { PrepPulse as Pulse } from "@/lib/pulse";

/**
 * Today's preparation at a glance: the ledger of numbers. What you're on right now
 * sits on the task board, next to Carried over.
 */
export function PrepPulse({ pulse }: { pulse: Pulse }) {
  return <TodayLedger streak={pulse.streak} week={pulse.week} />;
}
