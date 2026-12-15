"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { TargetIcon } from "lucide-react";
import { updateStudyGoal } from "@/actions/users";
import { NativeSelect } from "@/components/ui/native-select";
import { safe } from "@/lib/safe";
import { formatMinutes } from "@/lib/time";

const OPTIONS = [30, 60, 90, 120, 180, 240, 300, 360, 420, 480, 600, 720];

/** Daily study goal: days that reach it get a mark on the calendar. */
export function StudyGoalPicker({ minutes, ready }: { minutes: number | null; ready: boolean }) {
  const [value, setValue] = useOptimistic(minutes);
  const [pending, startTransition] = useTransition();
  const options = value && !OPTIONS.includes(value) ? [...OPTIONS, value].sort((a, b) => a - b) : OPTIONS;

  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <TargetIcon className="size-4 text-muted-foreground" aria-hidden="true" />
      <span className="text-muted-foreground">Daily goal</span>
      <NativeSelect
        className="w-32"
        value={value ?? ""}
        disabled={pending}
        aria-describedby={ready ? undefined : "goal-setup"}
        onChange={(e) => {
          const next = e.target.value ? Number(e.target.value) : null;
          startTransition(async () => {
            setValue(next);
            const res = await safe(updateStudyGoal(next));
            if (!res.ok) toast.error(res.error);
            else toast.success(next ? `Goal set: ${formatMinutes(next)} a day` : "Goal turned off");
          });
        }}
      >
        <option value="">No goal</option>
        {options.map((m) => (
          <option key={m} value={m}>
            {formatMinutes(m)}
          </option>
        ))}
      </NativeSelect>
      {!ready && (
        <span id="goal-setup" className="text-xs text-muted-foreground">
          Needs supabase/012_study_goal.sql
        </span>
      )}
    </label>
  );
}
