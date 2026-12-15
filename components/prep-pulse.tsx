import { NowCard, type NowTask } from "@/components/now-card";
import { TodayLedger } from "@/components/today-ledger";
import type { PrepPulse as Pulse } from "@/lib/pulse";

/**
 * Today's preparation at a glance: the ledger of numbers, then what you're on right now.
 * Shown above the task board.
 */
export function PrepPulse({ pulse, nowTasks }: { pulse: Pulse; nowTasks: NowTask[] }) {
  return (
    <>
      <TodayLedger streak={pulse.streak} week={pulse.week} />
      <section aria-label="Now" className="mt-4 min-w-0">
        <NowCard tasks={nowTasks} />
      </section>
    </>
  );
}
