import Link from "next/link";
import { calendarYears, formatDate, statsHref } from "@/lib/dates";
import { formatMinutes } from "@/lib/time";
import { cn } from "@/lib/utils";

/** Same shades as the heatmap at the top of Statistics. */
const LEVELS = [
  { min: 4 * 3600, label: "4h+", cell: "bg-heat-4 text-white" },
  { min: 2 * 3600, label: "2–4h", cell: "bg-heat-3 text-white" },
  { min: 3600, label: "1–2h", cell: "bg-heat-2" },
  { min: 1, label: "Under 1h", cell: "bg-heat-1" },
];
const levelOf = (seconds: number) => LEVELS.find((l) => seconds >= l.min);

/** "1h20", "45m". */
const short = (seconds: number) => {
  const m = Math.max(1, Math.round(seconds / 60));
  const h = Math.floor(m / 60);
  return h ? `${h}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m}m`;
};

/** Weeks run Friday to Thursday, like the rest of the app. */
const WEEK = ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"];
const column = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 2) % 7;

/** The whole calendar year, month by month; every day shows the time studied. */
export function YearCalendar({
  days,
  today,
  goalSeconds,
  goalPicker,
}: {
  days: { day: string; seconds: number }[];
  today: string;
  /** Days reaching this get a mark. */
  goalSeconds?: number;
  goalPicker?: React.ReactNode;
}) {
  const months = Array.from({ length: 12 }, (_, m) => days.filter((d) => Number(d.day.slice(5, 7)) === m + 1));

  return (
    <div className="grid gap-5">
      <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {months.map((month) => {
          const first = month[0].day;
          const total = month.reduce((a, d) => a + d.seconds, 0);
          return (
            <section key={first} aria-label={formatDate(first, "MMMM")} className="grid content-start gap-1.5">
              <h3 className="flex items-baseline justify-between text-sm">
                <span className="font-medium">{formatDate(first, "MMMM")}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{total ? formatMinutes(Math.round(total / 60)) : ""}</span>
              </h3>
              <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] text-muted-foreground" aria-hidden="true">
                {WEEK.map((w) => (
                  <span key={w}>{w.slice(0, 2)}</span>
                ))}
              </div>
              <ol className="grid grid-cols-7 gap-0.5">
                {month.map((d, i) => {
                  const level = levelOf(d.seconds);
                  const future = d.day > today;
                  const met = goalSeconds !== undefined && d.seconds >= goalSeconds;
                  const label = `${formatDate(d.day, "EEE d MMM")}: ${d.seconds ? formatMinutes(Math.max(1, Math.round(d.seconds / 60))) : future ? "still to come" : "nothing"}${met ? ", goal met" : ""}`;
                  const Cell = future ? "span" : "button";
                  return (
                    <li key={d.day} style={i === 0 ? { gridColumnStart: column(d.day) + 1 } : undefined} className="min-w-0">
                      <Cell
                        {...(future ? {} : { type: "button" as const, "data-day": d.day })}
                        title={future ? label : `${label}. Tap to see what you studied.`}
                        className={cn(
                          "relative flex aspect-square w-full min-w-0 flex-col items-center justify-center rounded-[5px] leading-none",
                          level ? level.cell : future ? "border border-dashed" : "bg-muted",
                          d.day === today && "ring-2 ring-foreground/70",
                          !future && "cursor-pointer outline-none transition hover:brightness-125 focus-visible:ring-3 focus-visible:ring-ring",
                        )}
                      >
                      <span className={cn("text-[9px]", level ? "opacity-80" : "text-muted-foreground")} aria-hidden="true">
                        {Number(d.day.slice(8))}
                      </span>
                      {d.seconds > 0 && (
                        <span className="mt-px text-[8.5px] font-semibold tracking-tight tabular-nums sm:text-[9px]" aria-hidden="true">
                          {short(d.seconds)}
                        </span>
                      )}
                      {met && <span className="absolute top-[3px] right-[3px] size-1.5 rounded-full bg-white shadow-[0_0_0_1px_rgb(0_0_0/0.25)]" aria-hidden="true" />}
                      <span className="sr-only">{label}</span>
                      </Cell>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>{goalPicker}</div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {[...LEVELS].reverse().map((l) => (
            <span key={l.label} className="inline-flex items-center gap-1.5">
              <span className={cn("size-3 rounded-[3px]", l.cell)} aria-hidden="true" />
              {l.label}
            </span>
          ))}
          {goalSeconds !== undefined && (
            <span className="inline-flex items-center gap-1.5">
              <span className="relative size-3 rounded-[3px] bg-heat-3" aria-hidden="true">
                <span className="absolute top-px right-px size-1 rounded-full bg-white" />
              </span>
              Goal met
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** 2026 … 2030: which year the calendar shows. The current year is the default. */
export function YearPicker({ value, period, picked, today }: { value: number; period: number; picked?: number; today: string }) {
  const thisYear = Number(today.slice(0, 4));
  return (
    <nav aria-label="Year" className="-mx-1 max-w-full overflow-x-auto px-1">
      <ul className="inline-flex gap-1 rounded-xl bg-muted p-1">
        {calendarYears(today).map((y) => (
          <li key={y}>
            <Link
              href={statsHref(period, y === thisYear ? undefined : y)}
              scroll={false}
              aria-current={y === value ? "page" : undefined}
              className={cn(
                "flex h-7 items-center rounded-lg px-2.5 text-xs text-muted-foreground tabular-nums transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                y === value && "bg-background font-medium text-foreground shadow-xs",
              )}
            >
              {y}
              {y === thisYear && picked !== undefined && picked !== thisYear ? <span className="sr-only"> (this year)</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
