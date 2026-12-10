"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useNow } from "@/components/timer-provider";
import { buttonVariants } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { TZ, addDays, formatDate, formatDayLabel } from "@/lib/dates";
import { formatMinutes } from "@/lib/time";
import { cn } from "@/lib/utils";

function greeting(hour: number) {
  if (hour < 5) return "Working late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * The top of a day's page: which day it is and how to move between days. Today's
 * numbers live in the ledger underneath; for other days, the time studied shows here.
 */
export function DayHeader({ date, today, trackedSeconds }: { date: string; today: string; trackedSeconds: number }) {
  const router = useRouter();
  const now = useNow();
  const isToday = date === today;
  const hrefFor = (d: string) => (d === today ? "/" : `/?date=${d}`);

  return (
    <header className="flex flex-wrap items-end gap-x-6 gap-y-4">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">
          {isToday && `${greeting(Number(formatInTimeZone(now, TZ, "H")))}. `}
          {formatDate(date, "EEEE, d MMMM yyyy")}
        </p>
        <h1 className="mt-1 font-heading text-4xl leading-none font-semibold tracking-[-0.035em] md:text-5xl">{formatDayLabel(date, today)}</h1>
        {!isToday && (
          <p className="mt-3 text-sm text-muted-foreground">
            Studied this day: <span className="font-semibold text-foreground tabular-nums">{trackedSeconds >= 60 ? formatMinutes(Math.floor(trackedSeconds / 60)) : "nothing"}</span>
          </p>
        )}
      </div>
      <nav aria-label="Days" className="ml-auto flex flex-wrap items-center gap-1.5">
        {!isToday && (
          <Link href="/" className={cn(buttonVariants({ variant: "outline" }), "h-9 rounded-xl px-3")}>
            Back to today
          </Link>
        )}
        <Link href={hrefFor(addDays(date, -1))} className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-9 rounded-xl")} aria-label="Previous day">
          <ChevronLeftIcon />
        </Link>
        <DatePicker value={date} onChange={(d) => router.push(hrefFor(d))} size="sm" align="end" className="w-auto min-w-48" aria-label="Go to a day" />
        <Link href={hrefFor(addDays(date, 1))} className={cn(buttonVariants({ variant: "outline", size: "icon" }), "size-9 rounded-xl")} aria-label="Next day">
          <ChevronRightIcon />
        </Link>
      </nav>
    </header>
  );
}
