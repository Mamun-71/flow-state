"use client";

import { useState, useTransition } from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { createHabit, updateHabit, type HabitInput } from "@/actions/habits";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/task-fields";
import { HabitsIcon } from "@/components/icons";
import { CATEGORY_COLORS, readableOn } from "@/lib/colors";
import { EVERY_DAY, HABIT_KINDS, MAX_UNITS, PRAYER_UNITS, WEEKDAYS } from "@/lib/habit-rules";
import type { Habit, HabitKind } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

const numbered = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));

const PRESETS: { label: string; name: string; kind: HabitKind; units?: string[]; unit?: string; color: string }[] = [
  { label: "Five prayers", name: "Namaz", kind: "units", units: PRAYER_UNITS, color: "#1baf7a" },
  { label: "Water, 8 glasses", name: "Drink water", kind: "units", units: numbered(8), unit: "glasses", color: "#2a78d6" },
  { label: "Exercise", name: "Exercise", kind: "check", color: "#eb6834" },
  { label: "Read Quran", name: "Read Quran", kind: "check", color: "#4a3aa7" },
  { label: "No smoking", name: "No smoking", kind: "avoid", color: "#e34948" },
];

/** Add or edit a habit. `habit` undefined means "Add". */
export function HabitDialog({
  open,
  onOpenChange,
  habit,
  initialName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit?: Habit;
  /** Prefill the name of a new habit (from the quick entry). */
  initialName?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg">
        {open && <HabitForm key={habit?.id ?? "new"} habit={habit} initialName={initialName} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function HabitForm({ habit, initialName, onDone }: { habit?: Habit; initialName?: string; onDone: () => void }) {
  const [name, setName] = useState(habit?.name ?? initialName ?? "");
  const [kind, setKind] = useState<HabitKind>(habit?.kind ?? "check");
  const [units, setUnits] = useState<string[]>(habit?.units?.length ? habit.units : PRAYER_UNITS);
  const [unit, setUnit] = useState(habit?.unit ?? "");
  const [days, setDays] = useState(habit?.days ?? EVERY_DAY);
  const [color, setColor] = useState<string>(habit?.color ?? CATEGORY_COLORS[0].hex);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const custom = !CATEGORY_COLORS.some((c) => c.hex.toLowerCase() === color.toLowerCase());

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setName(p.name);
    setKind(p.kind);
    if (p.units) setUnits(p.units);
    setUnit(p.unit ?? "");
    setDays(EVERY_DAY);
    setColor(p.color);
    setErrors({});
  };

  /** Change how many units; new ones continue the numbering, removed ones drop off the end. */
  const resize = (n: number) => {
    const count = Math.min(MAX_UNITS, Math.max(1, n));
    const allNumbers = units.every((u) => /^\d+$/.test(u));
    setUnits(Array.from({ length: count }, (_, i) => units[i] ?? (allNumbers || units.length === 0 ? String(i + 1) : `Part ${i + 1}`)));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: HabitInput = { name, kind, units: kind === "units" ? units : undefined, unit, days, color };
    startTransition(async () => {
      const res = await safe(habit ? updateHabit(habit.id, input) : createHabit(input));
      if (res.ok) {
        toast.success(habit ? "Habit saved" : `Added “${name.trim()}”`);
        onDone();
      } else {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
      }
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex items-start gap-3 border-b px-5 pt-5 pb-4 pr-12">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `color-mix(in oklab, ${color} 16%, transparent)`, color }}>
          <HabitsIcon className="size-5.5" />
        </span>
        <div>
          <DialogTitle className="text-lg font-semibold">{habit ? "Edit habit" : "New habit"}</DialogTitle>
          <DialogDescription>{habit ? "Changes apply from now on; past check-ins stay." : "Check it off each day, or in the evening review."}</DialogDescription>
        </div>
      </div>

      <div className="grid gap-5 p-5">
        {!habit && (
          <div className="grid gap-2">
            <p className="text-sm font-medium">Quick start</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-sm outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="size-2 rounded-full" style={{ backgroundColor: p.color }} aria-hidden="true" />
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid gap-1.5">
          <Label htmlFor="habit-name">Name</Label>
          <Input id="habit-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Morning walk" className="h-11 text-base" aria-invalid={Boolean(errors.name)} />
          <FieldError message={errors.name} />
        </div>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Kind</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {HABIT_KINDS.map((k) => (
              <label
                key={k.value}
                className={cn(
                  "grid cursor-pointer content-start gap-1 rounded-xl border p-3 transition-colors hover:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                  kind === k.value && "border-primary/50 bg-primary/[0.07]",
                )}
              >
                <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="sr-only" />
                <span className="text-sm font-medium">{k.label}</span>
                <span className="text-xs text-muted-foreground">{k.text}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {kind === "units" && (
          <fieldset className="grid gap-3 rounded-2xl border p-3.5">
            <legend className="px-1 text-sm font-medium">Units</legend>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1" role="group" aria-label="Number of units">
                <Button type="button" variant="outline" size="icon-sm" className="size-9 rounded-lg" disabled={units.length <= 1} onClick={() => resize(units.length - 1)} aria-label="One unit fewer">
                  <MinusIcon />
                </Button>
                <span className="min-w-16 text-center text-sm font-semibold tabular-nums" aria-live="polite">
                  {units.length} {units.length === 1 ? "unit" : "units"}
                </span>
                <Button type="button" variant="outline" size="icon-sm" className="size-9 rounded-lg" disabled={units.length >= MAX_UNITS} onClick={() => resize(units.length + 1)} aria-label="One unit more">
                  <PlusIcon />
                </Button>
              </div>
              <div className="flex gap-1.5 text-xs">
                <button type="button" className="rounded-md px-1.5 py-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => setUnits(PRAYER_UNITS)}>
                  Five prayers
                </button>
                <button type="button" className="rounded-md px-1.5 py-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => setUnits(numbered(units.length))}>
                  Number them
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {units.map((u, i) => (
                <Input
                  key={i}
                  value={u}
                  onChange={(e) => setUnits(units.map((x, j) => (j === i ? e.target.value : x)))}
                  maxLength={20}
                  aria-label={`Unit ${i + 1} name`}
                  aria-invalid={!u.trim()}
                  className="h-9"
                />
              ))}
            </div>
            <FieldError message={errors.units ?? Object.entries(errors).find(([k]) => k.startsWith("units."))?.[1]} />
            <div className="grid gap-1.5">
              <Label htmlFor="habit-unit">What they are (optional)</Label>
              <Input id="habit-unit" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} placeholder="prayers, glasses, pages…" className="h-9" />
            </div>
          </fieldset>
        )}

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Days</legend>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((d, i) => {
              const on = (days & (1 << i)) !== 0;
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setDays(days ^ (1 << i))}
                  className={cn(
                    "h-9 min-w-11 rounded-xl border px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    on ? "border-primary/50 bg-primary/10 font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60",
                  )}
                >
                  {d}
                </button>
              );
            })}
            <button type="button" onClick={() => setDays(EVERY_DAY)} className="h-9 rounded-xl px-2 text-xs text-muted-foreground underline-offset-4 hover:underline">
              Every day
            </button>
          </div>
          <FieldError message={errors.days} />
        </fieldset>

        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">Theme colour</legend>
          <p className="-mt-1 mb-1 text-xs text-muted-foreground">Fills in what you tick off, and marks this habit everywhere.</p>
          <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Theme colour">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                role="radio"
                aria-checked={color.toLowerCase() === c.hex}
                aria-label={c.name}
                onClick={() => setColor(c.hex)}
                className="flex size-9 items-center justify-center rounded-xl outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className={cn("size-6 rounded-full", color.toLowerCase() === c.hex && "ring-2 ring-foreground/70 ring-offset-2 ring-offset-popover")} style={{ backgroundColor: c.hex }} />
              </button>
            ))}
            <label
              className={cn(
                "relative flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-2.5 text-sm text-muted-foreground hover:bg-muted/60 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                custom && "border-primary/50 text-foreground",
              )}
            >
              <span className="size-5 rounded-full border" style={{ background: custom ? color : "conic-gradient(#e34948, #eda100, #1baf7a, #2a78d6, #4a3aa7, #e87ba4, #e34948)" }} aria-hidden="true" />
              Your own
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Pick any colour" />
            </label>
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            Preview:
            <span className="inline-flex h-7 items-center rounded-lg px-2.5 font-semibold" style={{ backgroundColor: color, color: readableOn(color) }}>
              Done
            </span>
          </div>
        </fieldset>
      </div>

      <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-popover/95 px-5 py-3.5 backdrop-blur">
        <Button type="button" variant="outline" className="h-10 px-4" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" className="h-10 px-5" disabled={pending}>
          {pending ? "Saving…" : habit ? "Save habit" : "Add habit"}
        </Button>
      </div>
    </form>
  );
}
