"use client";

import { useRef, useState, useTransition } from "react";
import { getStudyDay } from "@/actions/stats";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatTime } from "@/lib/dates";
import { formatMinutes } from "@/lib/time";
import type { StudyDay } from "@/lib/study-day";

const minutes = (seconds: number) => formatMinutes(Math.max(1, Math.round(seconds / 60)));

/**
 * Wraps the year calendar: tapping a day (a button with data-day) opens what was studied
 * that day, loaded only then.
 */
export function StudyDayDetails({ children, load = getStudyDay }: { children: React.ReactNode; load?: typeof getStudyDay }) {
  const [day, setDay] = useState<string | null>(null);
  const [data, setData] = useState<StudyDay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const latest = useRef<string | null>(null);

  function open(next: string) {
    setDay(next);
    setData(null);
    setError(null);
    latest.current = next;
    startTransition(async () => {
      const res = await load(next);
      if (latest.current !== next) return; // another day was tapped meanwhile
      if (res.ok) setData(res.data);
      else setError(res.error);
    });
  }

  return (
    <>
      <div
        onClick={(e) => {
          const button = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-day]");
          if (button?.dataset.day) open(button.dataset.day);
        }}
      >
        {children}
      </div>
      <Dialog open={day !== null} onOpenChange={(o) => !o && setDay(null)}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] gap-4 overflow-y-auto sm:max-w-md">
          <div className="pr-8">
            <DialogTitle className="font-heading text-lg font-semibold">{day ? formatDate(day, "EEEE, d MMMM yyyy") : ""}</DialogTitle>
            <DialogDescription>
              {data
                ? data.totalSeconds
                  ? `${minutes(data.totalSeconds)} in ${data.sittings} ${data.sittings === 1 ? "sitting" : "sittings"}${data.first && data.last ? `, ${formatTime(data.first)} to ${formatTime(data.last)}` : ""}.`
                  : "Nothing studied this day."
                : error
                  ? error
                  : "Loading…"}
            </DialogDescription>
          </div>

          {pending && !data && (
            <div className="grid gap-2" aria-hidden="true">
              <Skeleton className="h-12 rounded-xl" />
              <Skeleton className="h-12 rounded-xl" />
            </div>
          )}

          {data && data.tasks.length > 0 && (
            <ul className="grid gap-2">
              {data.tasks.map((t) => (
                <li key={t.id} className="grid gap-1.5 rounded-xl border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium break-words">{t.title}</p>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: t.color ?? "var(--muted-foreground)" }} aria-hidden="true" />
                        <span className="truncate">
                          {t.category}
                          {t.subcategory ? ` · ${t.subcategory}` : ""}
                        </span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums">{minutes(t.seconds)}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">{Math.round((t.seconds / data.totalSeconds) * 100)}%</p>
                    </div>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <div className="h-full rounded-full" style={{ width: `${(t.seconds / data.totalSeconds) * 100}%`, backgroundColor: t.color ?? "var(--primary)" }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
