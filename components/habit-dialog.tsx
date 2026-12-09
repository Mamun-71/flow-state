"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createHabit, updateHabit, type HabitInput } from "@/actions/habits";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/task-fields";
import { HabitsIcon } from "@/components/icons";
import { CATEGORY_COLORS } from "@/lib/colors";
import { EVERY_DAY, WEEKDAYS } from "@/lib/habit-rules";
import type { Habit, HabitKind } from "@/lib/database.types";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

const KINDS: { value: HabitKind; title: string; text: string }[] = [
  { value: "prayer", title: "Five prayers", text: "Fajr to Isha, each marked on time, late or missed" },
  { value: "do", title: "Do", text: "Something to do, once or an amount (30 min, 2 pages)" },
  { value: "avoid", title: "Avoid", text: "Something to stay away from: a clean day or a slip" },
];

const PRESETS: (HabitInput & { label: string })[] = [
  { label: "Namaz (5 times)", name: "Namaz", kind: "prayer", target: 5, days: EVERY_DAY, color: "#1baf7a" },
  { label: "No smoking", name: "No smoking", kind: "avoid", target: 1, days: EVERY_DAY, color: "#e34948" },
  { label: "Exercise 30 min", name: "Exercise", kind: "do", target: 30, unit: "min", days: EVERY_DAY, color: "#2a78d6" },
  { label: "Read Quran", name: "Read Quran", kind: "do", target: 2, unit: "pages", days: EVERY_DAY, color: "#4a3aa7" },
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
  const [kind, setKind] = useState<HabitKind>(habit?.kind ?? "do");
  const [target, setTarget] = useState(String(habit?.target ?? 1));
  const [unit, setUnit] = useState(habit?.unit ?? "");
  const [days, setDays] = useState(habit?.days ?? EVERY_DAY);
  const [color, setColor] = useState<string>(habit?.color ?? CATEGORY_COLORS[0].hex);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setName(p.name);
    setKind(p.kind);
    setTarget(String(p.target));
    setUnit(p.unit ?? "");
    setDays(p.days);
    setColor(p.color ?? CATEGORY_COLORS[0].hex);
    setErrors({});
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: HabitInput = { name, kind, target: Number(target) || 1, unit, days, color };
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
      <div className="flex items-start gap-3 border-b bg-gradient-to-b from-primary/[0.06] to-transparent px-5 pt-5 pb-4 pr-12">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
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
                  <span className="size-2 rounded-full" style={{ backgroundColor: p.color ?? undefined }} aria-hidden="true" />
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
            {KINDS.map((k) => (
              <label
                key={k.value}
                className={cn(
                  "grid cursor-pointer gap-1 rounded-xl border p-3 transition-colors hover:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                  kind === k.value && "border-primary/50 bg-primary/[0.07]",
                )}
              >
                <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="sr-only" />
                <span className="text-sm font-medium">{k.title}</span>
                <span className="text-xs text-muted-foreground">{k.text}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {kind === "do" && (
          <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="habit-target">Daily goal</Label>
              <Input id="habit-target" inputMode="numeric" value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ""))} className="h-10 tabular-nums" aria-invalid={Boolean(errors.target)} />
              <FieldError message={errors.target} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="habit-unit">Unit (optional)</Label>
              <Input id="habit-unit" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={20} placeholder="min, pages, glasses…" className="h-10" />
              <p className="text-xs text-muted-foreground">Goal 1 with no unit means a simple done / not done.</p>
            </div>
          </div>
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
          <legend className="mb-2 text-sm font-medium">Colour</legend>
          <div className="flex flex-wrap gap-1.5" role="radiogroup">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                role="radio"
                aria-checked={color === c.hex}
                aria-label={c.name}
                onClick={() => setColor(c.hex)}
                className="flex size-9 items-center justify-center rounded-xl outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className={cn("size-6 rounded-full", color === c.hex && "ring-2 ring-foreground/70 ring-offset-2 ring-offset-popover")} style={{ backgroundColor: c.hex }} />
              </button>
            ))}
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
