import type { BreakdownRow } from "@/lib/stats";
import { formatMinutesLong } from "@/lib/time";

const pct = (n: number) => `${Math.round(n * 100)}%`;
const time = (seconds: number) => formatMinutesLong(Math.round(seconds / 60));

/** Every category with its time, and every subcategory under it. */
export function CategoryTime({ rows }: { rows: BreakdownRow[] }) {
  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No time tracked in this period yet.</p>;
  }
  const max = rows[0].seconds;

  return (
    <ul className="grid gap-4">
      {rows.map((row) => {
        const color = row.color ?? "var(--status-todo)";
        return (
          <li key={row.id} className="grid gap-2 rounded-2xl border p-3.5">
            <div className="grid gap-1.5">
              <div className="flex items-center gap-2 text-sm">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-semibold">{row.name}</span>
                <span className="font-semibold tabular-nums">{time(row.seconds)}</span>
                <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">{pct(row.share)}</span>
              </div>
              <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                <span className="block h-full rounded-full" style={{ width: `${(row.seconds / max) * 100}%`, backgroundColor: color }} />
              </span>
            </div>
            {row.subcategories.length > 0 && (
              <ul className="grid gap-1.5 border-l-2 pl-3" style={{ borderColor: `color-mix(in oklab, ${color} 35%, transparent)` }} aria-label={`${row.name} subcategories`}>
                {row.subcategories.map((s) => (
                  <li key={s.id} className="grid gap-1">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="min-w-0 flex-1 truncate text-muted-foreground">{s.name}</span>
                      <span className="tabular-nums">{time(s.seconds)}</span>
                      <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">{pct(s.share)}</span>
                    </div>
                    <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                      <span className="block h-full rounded-full opacity-70" style={{ width: `${s.share * 100}%`, backgroundColor: color }} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
