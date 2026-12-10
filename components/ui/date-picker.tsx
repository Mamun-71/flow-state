"use client";

import { useState } from "react";
import { CalendarDaysIcon, ChevronDownIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { addDays, formatDate, todayStr } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Weeks start on Friday everywhere in DaybookLife (0 = Sunday … 5 = Friday). */
export const WEEK_STARTS_ON = 5;

const pad = (n: number) => String(n).padStart(2, "0");
/** "yyyy-MM-dd" ⇄ a local Date at midnight (what the day picker works with). */
const toDate = (v: string) => {
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const toStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * A button that opens a month calendar in a popover. Value is "yyyy-MM-dd".
 * Shows quick picks (Yesterday / Today / Tomorrow) under the calendar.
 */
export function DatePicker({
  id,
  value,
  onChange,
  placeholder = "Pick a date",
  invalid,
  className,
  size = "default",
  align = "start",
  clearable = false,
  min,
  max,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
}: {
  /** Show a Clear button (the value becomes ""). */
  clearable?: boolean;
  /** Earliest and latest days that can be picked ("yyyy-MM-dd"). */
  min?: string;
  max?: string;
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  invalid?: boolean;
  className?: string;
  size?: "default" | "sm";
  align?: "start" | "center" | "end";
  "aria-label"?: string;
  "aria-describedby"?: string;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState<Date>(() => (value ? toDate(value) : new Date()));
  const selected = value ? toDate(value) : undefined;

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  const today = open ? todayStr() : "";
  const quick = open
    ? [
        { label: "Yesterday", value: addDays(today, -1) },
        { label: "Today", value: today },
        { label: "Tomorrow", value: addDays(today, 1) },
      ].filter((q) => (!min || q.value >= min) && (!max || q.value <= max))
    : [];

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setMonth(value ? toDate(value) : toDate(todayStr()));
        setOpen(next);
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            id={id}
            aria-label={ariaLabel}
            aria-describedby={ariaDescribedBy}
            data-invalid={invalid || undefined}
            className={cn(
              "group/date flex w-full min-w-0 items-center gap-2.5 rounded-xl border border-input bg-card text-left text-sm shadow-xs transition-all outline-none",
              "hover:border-primary/40 hover:bg-primary/[0.03] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
              "aria-expanded:border-primary/50 aria-expanded:ring-3 aria-expanded:ring-primary/15",
              "data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20 dark:bg-input/30",
              size === "sm" ? "h-9 pr-2 pl-1" : "h-10 pr-2.5 pl-1.5",
              className,
            )}
          />
        }
      >
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover/date:bg-primary/15",
            size === "sm" ? "size-7" : "size-7.5",
          )}
          aria-hidden="true"
        >
          <CalendarDaysIcon className="size-4" />
        </span>
        <span className={cn("min-w-0 flex-1 truncate tabular-nums", !value && "text-muted-foreground")}>
          {value ? formatDate(value, "EEE, d MMM yyyy") : placeholder}
        </span>
        <ChevronDownIcon
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-aria-expanded/date:rotate-180"
          aria-hidden="true"
        />
      </PopoverTrigger>
      <PopoverContent align={align} className="w-auto gap-0 overflow-hidden rounded-2xl p-0 shadow-xl">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(d) => d && pick(toStr(d))}
          month={month}
          onMonthChange={setMonth}
          weekStartsOn={WEEK_STARTS_ON}
          captionLayout="dropdown"
          startMonth={min ? toDate(min) : new Date(2015, 0)}
          endMonth={max ? toDate(max) : new Date(new Date().getFullYear() + 5, 11)}
          disabled={[...(min ? [{ before: toDate(min) }] : []), ...(max ? [{ after: toDate(max) }] : [])]}
          className="p-3"
          autoFocus
        />
        {(quick.length > 0 || (clearable && value)) && (
        <div className="flex items-center gap-1.5 border-t bg-muted/40 px-3 py-2.5">
          {quick.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => pick(q.value)}
              className={cn(
                "flex-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-all outline-none hover:-translate-y-px hover:border-primary/40 hover:bg-card hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50",
                value === q.value ? "border-primary/40 bg-primary/10 text-primary" : "bg-card/60 text-muted-foreground",
              )}
            >
              {q.label}
            </button>
          ))}
          {clearable && value && (
            <button
              type="button"
              onClick={() => pick("")}
              className="rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-destructive/10 hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              Clear
            </button>
          )}
        </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
