"use client";

import { useState } from "react";
import { formatDate } from "@/lib/dates";
import { formatMinutes } from "@/lib/time";
import { cn } from "@/lib/utils";

const hm = (seconds: number) => (seconds < 60 ? "0m" : formatMinutes(Math.round(seconds / 60)));

// ── Consistency heatmap ─────────────────────────────────────────

/** Fixed study thresholds, so a colour means the same thing in every period. */
const LEVELS = [
  { min: 4 * 3600, label: "4h+", cell: "bg-heat-4" },
  { min: 2 * 3600, label: "2–4h", cell: "bg-heat-3" },
  { min: 3600, label: "1–2h", cell: "bg-heat-2" },
  { min: 15 * 60, label: "15m–1h", cell: "bg-heat-1" },
];
const levelOf = (seconds: number) => LEVELS.find((l) => seconds >= l.min);

/**
 * One square per day, a column per week (Friday on top). Hover or focus a day to read it.
 */
export function ConsistencyHeatmap({ days, today }: { days: { day: string; seconds: number }[]; today: string }) {
  const [hover, setHover] = useState<{ day: string; seconds: number } | null>(null);
  // Pad the first column so every row is one weekday (Friday = row 0).
  const lead = (new Date(`${days[0]?.day ?? today}T00:00:00Z`).getUTCDay() + 2) % 7;
  const cells: ({ day: string; seconds: number } | null)[] = [...Array.from({ length: lead }, () => null), ...days];
  const weeks = Math.ceil(cells.length / 7);
  const size = weeks > 30 ? "size-2.5 rounded-[3px]" : weeks > 8 ? "size-3.5 rounded-[4px]" : "size-6 rounded-md";
  const shown = hover ?? days.findLast((d) => d.day <= today) ?? null;

  return (
    <figure className="grid gap-3">
      <div className="overflow-x-auto pb-1">
        <div
          role="grid"
          aria-label="Study time per day"
          className="grid w-max grid-flow-col grid-rows-7 gap-[3px]"
          onMouseLeave={() => setHover(null)}
        >
          {cells.map((c, i) =>
            c ? (
              <span
                key={c.day}
                role="gridcell"
                tabIndex={0}
                aria-label={`${formatDate(c.day, "EEEE d MMMM")}: ${hm(c.seconds)}`}
                onMouseEnter={() => setHover(c)}
                onFocus={() => setHover(c)}
                onBlur={() => setHover(null)}
                className={cn(
                  size,
                  "outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  levelOf(c.seconds)?.cell ?? "bg-muted",
                  c.day === today && "ring-2 ring-foreground/50 ring-offset-1 ring-offset-card",
                  c.day > today && "opacity-30",
                )}
              />
            ) : (
              <span key={`pad-${i}`} className={size} aria-hidden="true" />
            ),
          )}
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span className="min-h-4 tabular-nums" aria-live="polite">
          {shown && (
            <>
              <span className="font-medium text-foreground">{formatDate(shown.day, "EEE d MMM")}</span>: {hm(shown.seconds)}
            </>
          )}
        </span>
        <span className="flex items-center gap-1.5">
          Less
          <span className="size-2.5 rounded-[3px] bg-muted" title="Under 15m" />
          {[...LEVELS].reverse().map((l) => (
            <span key={l.label} className={cn("size-2.5 rounded-[3px]", l.cell)} title={l.label} />
          ))}
          More
        </span>
      </figcaption>
    </figure>
  );
}

// ── Bars with a hover readout ───────────────────────────────────

type Bar = { key: string; label: string; seconds: number; tick?: string };

/**
 * Vertical single-series bars. Values are read on hover / focus in one line under the
 * chart; the highest bar is named there by default.
 */
function Bars({ bars, height = "h-36", empty, describe }: { bars: Bar[]; height?: string; empty: string; describe: (b: Bar) => string }) {
  const [hover, setHover] = useState<Bar | null>(null);
  const max = Math.max(...bars.map((b) => b.seconds), 0);
  if (max < 60) return <p className="py-10 text-center text-sm text-muted-foreground">{empty}</p>;
  const peak = bars.reduce((a, b) => (b.seconds > a.seconds ? b : a));
  const shown = hover ?? peak;

  return (
    <figure className="grid gap-2">
      <div className={cn("flex items-end gap-[2px] border-b border-border", height)} onMouseLeave={() => setHover(null)}>
        {bars.map((b) => (
          <button
            key={b.key}
            type="button"
            aria-label={describe(b)}
            onMouseEnter={() => setHover(b)}
            onFocus={() => setHover(b)}
            onBlur={() => setHover(null)}
            className="group flex h-full min-w-0 flex-1 items-end outline-none"
          >
            <span
              className={cn(
                "w-full rounded-t-[4px] transition-colors",
                b.key === shown.key ? "bg-primary" : "bg-primary/35 group-hover:bg-primary/60",
                "group-focus-visible:ring-2 group-focus-visible:ring-ring",
              )}
              style={{ height: `${Math.max(b.seconds > 0 ? 3 : 0, (b.seconds / max) * 100)}%` }}
            />
          </button>
        ))}
      </div>
      <div className="flex gap-[2px] text-[11px] text-muted-foreground tabular-nums" aria-hidden="true">
        {bars.map((b) => (
          <span key={b.key} className="min-w-0 flex-1 text-center">
            {b.tick ?? ""}
          </span>
        ))}
      </div>
      <figcaption className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
        {hover ? describe(hover) : `Most: ${describe(peak)}`}
      </figcaption>
    </figure>
  );
}

const hourName = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;

/** Study time by hour of the day, across the whole period. */
export function HourRhythm({ hours }: { hours: number[] }) {
  return (
    <Bars
      bars={hours.map((seconds, h) => ({ key: String(h), label: hourName(h), seconds, tick: h % 6 === 0 ? hourName(h) : undefined }))}
      empty="Track some time to see which hours you study in."
      describe={(b) => `${b.label}–${hourName((Number(b.key) + 1) % 24)}: ${hm(b.seconds)} in total`}
    />
  );
}

/** Average study time on each weekday (Friday first, like the rest of the app). */
export function WeekdayBars({ weekdays }: { weekdays: { label: string; seconds: number }[] }) {
  return (
    <Bars
      height="h-32"
      bars={weekdays.map((w) => ({ key: w.label, label: w.label, seconds: w.seconds, tick: w.label }))}
      empty="Track some time to compare your weekdays."
      describe={(b) => `${b.label}: ${hm(b.seconds)} on average`}
    />
  );
}

/** How many sittings fell in each length band: horizontal bars, counts labelled. */
export function FocusBands({ bands }: { bands: { label: string; count: number }[] }) {
  const max = Math.max(...bands.map((b) => b.count), 1);
  return (
    <ul className="grid gap-2" aria-label="Sittings by length">
      {bands.map((b) => (
        <li key={b.label} className="grid grid-cols-[4.75rem_minmax(0,1fr)_2rem] items-center gap-2 text-xs">
          <span className="text-muted-foreground">{b.label}</span>
          <span className="h-3 rounded-r-[4px] bg-muted">
            <span className="block h-full rounded-r-[4px] bg-primary/70" style={{ width: `${(b.count / max) * 100}%` }} />
          </span>
          <span className="text-right font-medium tabular-nums">{b.count}</span>
        </li>
      ))}
    </ul>
  );
}
