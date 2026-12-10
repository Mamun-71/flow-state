"use client";

import { useState, useTransition } from "react";
import { PlusIcon, SlidersHorizontalIcon } from "lucide-react";
import { toast } from "sonner";
import { createHabit } from "@/actions/habits";
import { Button } from "@/components/ui/button";
import { CATEGORY_COLORS } from "@/lib/colors";
import { EVERY_DAY } from "@/lib/habit-rules";
import type { HabitKind } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

const KINDS: { value: HabitKind; label: string; hint: string }[] = [
  { value: "check", label: "Check", hint: "Do by check: tick it once a day" },
  { value: "units", label: "Units", hint: "Do by unit: opens the form to type your units" },
  { value: "avoid", label: "Avoid", hint: "Something to stay away from" },
];

/**
 * Add any habit in one line: type a name, pick Check / Units / Avoid, press Enter.
 * It starts as every day; "More options" opens the full form with the name filled in.
 */
export function HabitQuickAdd({ count, onMoreOptions }: { count: number; onMoreOptions: (name: string, kind?: HabitKind) => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<HabitKind>("check");
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    // Unit habits need their units typed in, so they open the full form.
    if (kind === "units") return onMoreOptions(trimmed, "units");
    start(async () => {
      const res = await safe(
        createHabit({ name: trimmed, kind, days: EVERY_DAY, color: CATEGORY_COLORS[count % CATEGORY_COLORS.length].hex }),
      );
      if (res.ok) {
        toast.success(`Added “${trimmed}”. Check it off below.`);
        setName("");
      } else toast.error(res.error);
    });
  };

  return (
    <form onSubmit={submit} aria-label="Add a habit" className="grid gap-2 rounded-3xl border bg-card p-2 shadow-xs focus-within:ring-3 focus-within:ring-ring/30 sm:flex sm:items-center sm:pl-4">
      <div className="flex min-w-0 flex-1 items-center gap-2 px-2 sm:px-0">
        <PlusIcon className="size-5 shrink-0 text-primary" aria-hidden="true" />
        <label htmlFor="habit-quick" className="sr-only">
          Habit name
        </label>
        <input
          id="habit-quick"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add any habit… e.g. Morning walk"
          maxLength={80}
          autoComplete="off"
          className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
        />
      </div>
      <div className="flex items-center gap-1.5">
        <div role="radiogroup" aria-label="Kind" className="flex flex-1 rounded-xl bg-muted p-1 sm:flex-none">
          {KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              role="radio"
              aria-checked={kind === k.value}
              title={k.hint}
              onClick={() => setKind(k.value)}
              className={cn(
                "h-8 flex-1 rounded-lg px-2.5 text-xs whitespace-nowrap text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex-none",
                kind === k.value && "bg-background font-medium text-foreground shadow-xs",
              )}
            >
              {k.label}
            </button>
          ))}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-10 shrink-0 rounded-xl text-muted-foreground"
          onClick={() => onMoreOptions(name.trim())}
          aria-label="More options (units, days, colour)"
          title="More options (units, days, colour)"
        >
          <SlidersHorizontalIcon />
        </Button>
        <Button type="submit" className="h-10 shrink-0 rounded-2xl px-4" disabled={pending || !name.trim()}>
          Add
        </Button>
      </div>
    </form>
  );
}
