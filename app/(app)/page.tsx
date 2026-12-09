import type { Metadata } from "next";
import { DayHeader } from "@/components/day-header";
import { PrepPulse } from "@/components/prep-pulse";
import { TaskBoard } from "@/components/task-board";
import { TodayHabits } from "@/components/today-habits";
import { getHabitsOverview } from "@/lib/habits";
import { getAllTime, getCategories, getDayBoard } from "@/lib/data";
import { isDateStr, secondsOnDay, todayStr } from "@/lib/dates";
import { getPrepPulse } from "@/lib/pulse";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const { date: dateParam } = await searchParams;
  const today = todayStr();
  const date = isDateStr(dateParam) ? dateParam : today;
  const isToday = date === today;

  const [board, categories, pulse, allTime, habits] = await Promise.all([
    getDayBoard(date, isToday),
    getCategories(),
    isToday ? getPrepPulse(today) : Promise.resolve(null),
    isToday ? getAllTime() : Promise.resolve(undefined),
    isToday ? getHabitsOverview(today) : Promise.resolve(null),
  ]);

  return (
    <>
      <DayHeader
        date={date}
        today={today}
        trackedSeconds={board.trackedSeconds}
        runningSince={board.runningSince}
        runningCountedSeconds={board.runningCountedSeconds}
        allTime={allTime}
      />
      {/* Shown once Habits is set up (supabase/007_habits.sql). */}
      {habits?.ready && <TodayHabits habits={habits.active} today={today} />}
      {pulse && (
        <PrepPulse
          pulse={pulse}
          nowTasks={[...board.tasks, ...board.carriedOver]
            .filter((t) => t.status === "in_progress")
            .map((t) => ({
              id: t.id,
              title: t.title,
              estimated_minutes: t.estimated_minutes,
              categoryName: t.category?.name ?? null,
              categoryColor: t.category?.color ?? null,
              trackedSeconds: t.trackedSeconds,
              todaySeconds: secondsOnDay(t.sessions, today),
            }))
            .sort((a, b) => b.todaySeconds - a.todaySeconds)}
        />
      )}
      <TaskBoard key={date} date={date} today={today} tasks={board.tasks} carriedOver={board.carriedOver} categories={categories} />
    </>
  );
}
