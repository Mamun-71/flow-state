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
