import { NowCard, type NowTask } from "@/components/now-card";
import { TodayLedger } from "@/components/today-ledger";
import type { PrepPulse as Pulse } from "@/lib/pulse";
import { formatMinutes } from "@/lib/time";

/**
 * Today's preparation at a glance: the ledger of numbers, then what you're on right
 * now next to how this week splits across subjects. Shown above the task board.
 */
export function PrepPulse({ pulse, nowTasks }: { pulse: Pulse; nowTasks: NowTask[] }) {
  return (
    <>
      <TodayLedger streak={pulse.streak} week={pulse.week} />
      <section aria-label="Now" className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] [&>*]:min-w-0">
        <NowCard tasks={nowTasks} />
        <Subjects week={pulse.week} />
      </section>
    </>
  );
}

/** This week's time by subject (category), largest first. */
function Subjects({ week }: { week: Pulse["week"] }) {
  const top = week.subjects.slice(0, 5);
  const extra = week.subjects.length - top.length;
  const max = Math.max(...top.map((s) => s.seconds), 1);

  return (
    <div className="flex flex-col rounded-3xl border bg-card p-5">
      <h2 className="font-heading text-[1.05rem] font-semibold tracking-tight">This week by subject</h2>
      {top.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Nothing yet this week. Time you track shows up here by category.</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {top.map((s) => (
            <li key={s.id} className="grid gap-1.5">
              <div className="flex items-baseline gap-2 text-sm">
                <span className="size-2 shrink-0 translate-y-[-1px] rounded-full" style={{ backgroundColor: s.color ?? "var(--status-todo)" }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                <span className="font-medium tabular-nums">{formatMinutes(Math.floor(s.seconds / 60))}</span>
              </div>
              <div className="h-1.5 rounded-full bg-muted" aria-hidden="true">
                <div className="h-full rounded-full" style={{ width: `${Math.max(3, (s.seconds / max) * 100)}%`, backgroundColor: s.color ?? "var(--status-todo)" }} />
              </div>
            </li>
          ))}
          {extra > 0 && <li className="text-xs text-muted-foreground">and {extra} more</li>}
        </ul>
      )}
    </div>
  );
}
