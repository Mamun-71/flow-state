"use client";

import { createContext, use, useEffect, useMemo, useOptimistic, useState } from "react";
import type { RunningTimer } from "@/lib/data";
import { dayOf } from "@/lib/dates";

type TimerView = {
  running: RunningTimer | null;
  /** Seconds from a just-stopped session, shown until the server data catches up. */
  frozen: Record<string, number>;
};

type StartInput = {
  id: string;
  title: string;
  estimated_minutes: number;
  categoryColor: string | null;
  previousSeconds: number;
  /** This task's finished seconds today (for the today-only timer bar). */
  todaySeconds?: number;
};

type TimerContextValue = TimerView & {
  /** Optimistic updates; call inside a transition. */
  optimisticStart: (task: StartInput) => void;
  optimisticStop: () => void;
  /** Current time on the server's clock (ms). */
  now: () => number;
  /** True while the Today page shows the running task inline, so the floating bar can hide. */
  docked: boolean;
  setDocked: (docked: boolean) => void;
};

const TimerContext = createContext<TimerContextValue | null>(null);
const NowContext = createContext<number>(0);

export function TimerProvider({
  running: serverRunning,
  serverNow,
  children,
}: {
  running: RunningTimer | null;
  serverNow: number;
  children: React.ReactNode;
}) {
  // The server's clock is the source of truth; the browser only animates the seconds.
  // `offset` = server clock − device clock. It starts at 0 (phones keep their clock
  // synced), is then measured with a round trip to /api/time, and is corrected if a
  // session ever appears to start in the future. (Comparing the page's render time with
  // its load time is NOT used: a slow load would make the clock lag by that many
  // seconds and freeze a just-started timer at 0:00.)
  const [offset, setOffset] = useState(0);
  const [tick, setTick] = useState(serverNow);

  useEffect(() => {
    let cancelled = false;
    const measure = async () => {
      try {
        const sent = Date.now();
        const res = await fetch("/api/time", { cache: "no-store" });
        const received = Date.now();
        const { now } = (await res.json()) as { now: number };
        // Ignore slow answers: the round trip makes them imprecise.
        if (!cancelled && received - sent < 3000) setOffset(Math.round(now - (sent + received) / 2));
      } catch {
        // Offline: keep the device clock.
      }
    };
    void measure();
    const id = setInterval(measure, 10 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);
  const [docked, setDocked] = useState(false);

  const [view, update] = useOptimistic<TimerView, (prev: TimerView) => TimerView>(
    useMemo(() => ({ running: serverRunning, frozen: {} }), [serverRunning]),
    (prev, fn) => fn(prev),
  );

  // Tick once per second, lined up with the moment the shown second changes, so the
  // digits never repeat or skip. Keyed on the start time (not the running object), so a
  // data refresh doesn't restart it. Catches up at once when the tab or phone wakes.
  const startedAt = view.running?.startedAt ?? null;
  useEffect(() => {
    if (!startedAt) return;
    const startMs = Date.parse(startedAt);
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tickAndSchedule = () => {
      const nowMs = Date.now() + offset;
      // A session can't start in the future: if it seems to, our clock is behind. Fix it
      // now instead of showing 0:00 until real time catches up.
      if (startMs - nowMs > 500) {
        setOffset((o) => o + (startMs - nowMs));
        return; // the effect re-runs with the corrected offset
      }
      setTick(nowMs);
      const intoSecond = (((nowMs - startMs) % 1000) + 1000) % 1000;
      // Fire just after the next whole second of elapsed time.
      timer = setTimeout(tickAndSchedule, 1000 - intoSecond + 20);
    };
    const resync = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timer);
      tickAndSchedule();
    };

    timer = setTimeout(tickAndSchedule, 0);
    document.addEventListener("visibilitychange", resync);
    window.addEventListener("focus", resync);
    window.addEventListener("pageshow", resync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", resync);
      window.removeEventListener("focus", resync);
      window.removeEventListener("pageshow", resync);
    };
  }, [startedAt, offset]);

  // Built once per change of the timer state (not every second), so components that
  // only need to know which task is running don't re-render on each tick.
  const value = useMemo<TimerContextValue>(() => {
    const now = () => Date.now() + offset;
    const stopCurrent = (prev: TimerView): TimerView["frozen"] => {
      if (!prev.running) return prev.frozen;
      const seconds = Math.max(0, (now() - Date.parse(prev.running.startedAt)) / 1000);
      const id = prev.running.task.id;
      return { ...prev.frozen, [id]: (prev.frozen[id] ?? 0) + seconds };
    };
    return {
      ...view,
      now,
      docked,
      setDocked,
      optimisticStop: () => update((prev) => ({ running: null, frozen: stopCurrent(prev) })),
      optimisticStart: (task) =>
        update((prev) => {
          if (prev.running?.task.id === task.id) return prev;
          const frozen = stopCurrent(prev);
          return {
            frozen,
            running: {
              sessionId: "optimistic",
              startedAt: new Date(now()).toISOString(),
              previousSeconds: task.previousSeconds + (frozen[task.id] ?? 0),
              todaySeconds: (task.todaySeconds ?? 0) + (frozen[task.id] ?? 0),
              todayDate: dayOf(now()),
              task: {
                id: task.id,
                title: task.title,
                estimated_minutes: task.estimated_minutes,
                categoryColor: task.categoryColor,
              },
            },
          };
        }),
    };
  }, [view, docked, offset, update]);

  return (
    <TimerContext value={value}>
      <NowContext value={tick}>{children}</NowContext>
    </TimerContext>
  );
}

export function useTimer() {
  const ctx = use(TimerContext);
  if (!ctx) throw new Error("useTimer must be used inside <TimerProvider>");
  return ctx;
}

/** Re-renders every second while a timer runs. */
export function useNow() {
  return use(NowContext);
}
