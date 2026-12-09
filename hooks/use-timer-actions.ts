"use client";

import { startTransition } from "react";
import { toast } from "sonner";
import { completeTask, pauseTimer, startTimer } from "@/actions/timer";
import { restoreStatus } from "@/actions/tasks";
import { useTimer } from "@/components/timer-provider";
import { safe } from "@/lib/safe";
import type { TaskStatus } from "@/lib/database.types";

type PlayInput = Parameters<ReturnType<typeof useTimer>["optimisticStart"]>[0];

// When you pause, the Pause button turns into Play in the same spot (and back). A
// double-click or a second tap would then undo what you just did: pause, then start
// again at once. So the opposite action is ignored for a moment after each one.
const SETTLE_MS = 900;
let last: { kind: "play" | "pause"; at: number } | null = null;
function tooSoonAfter(kind: "play" | "pause") {
  return last !== null && last.kind === kind && Date.now() - last.at < SETTLE_MS;
}

/**
 * Play / Pause / Done with optimistic updates. `alsoApply` runs inside the same
 * transition, so a caller (the board) can update its own optimistic state too.
 */
export function useTimerActions() {
  const timer = useTimer();

  const play = (task: PlayInput, alsoApply?: () => void) => {
    if (tooSoonAfter("pause")) return;
    last = { kind: "play", at: Date.now() };
    startTransition(async () => {
      timer.optimisticStart(task);
      alsoApply?.();
      const result = await safe(startTimer(task.id));
      if (!result.ok) toast.error(result.error);
    });
  };

  const pause = (alsoApply?: () => void) => {
    if (tooSoonAfter("play")) return;
    last = { kind: "pause", at: Date.now() };
    startTransition(async () => {
      timer.optimisticStop();
      alsoApply?.();
      const result = await safe(pauseTimer());
      if (!result.ok) toast.error(result.error);
    });
  };

  const complete = (task: { id: string; title: string; status: TaskStatus }, alsoApply?: () => void) =>
    startTransition(async () => {
      if (timer.running?.task.id === task.id) timer.optimisticStop();
      alsoApply?.();
      const result = await safe(completeTask(task.id));
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Done: ${task.title}`, {
        action: {
          label: "Undo",
          onClick: () =>
            startTransition(async () => {
              const undo = await safe(restoreStatus(task.id, task.status));
              if (!undo.ok) toast.error(undo.error);
            }),
        },
      });
    });

  return { play, pause, complete, running: timer.running };
}
