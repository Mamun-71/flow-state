"use client";

import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * A day from DaybookLife's own calendar plus a time. Value is "yyyy-MM-ddTHH:mm" (the
 * same as a datetime-local input), and min / max use that format too.
 */
export function DateTimePicker({
  value,
  onChange,
  min,
  max,
  className,
  "aria-label": ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const [day = "", time = ""] = value.split("T");
  const label = ariaLabel ?? "Date and time";

  return (
    <div className={cn("grid grid-cols-[minmax(0,1fr)_8.25rem] gap-1.5", className)}>
      <DatePicker
        size="sm"
        value={day}
        onChange={(d) => d && onChange(`${d}T${time || "00:00"}`)}
        min={min?.slice(0, 10)}
        max={max?.slice(0, 10)}
        aria-label={`${label}: day`}
      />
      <Input
        type="time"
        value={time}
        onChange={(e) => e.target.value && onChange(`${day}T${e.target.value}`)}
        aria-label={`${label}: time`}
        className="h-9 rounded-xl tabular-nums"
      />
    </div>
  );
}
