import type { Metadata } from "next";
import { DayHeader } from "@/components/day-header";
import { PrepPulse } from "@/components/prep-pulse";
import { ReviewPrompt } from "@/components/review-prompt";
import { TaskBoard } from "@/components/task-board";
import { getCategories, getDayBoard } from "@/lib/data";
import { isDateStr, secondsOnDay, todayStr } from "@/lib/dates";
import { getPrepPulse } from "@/lib/pulse";
import { TodayExtras } from "@/components/today-extras";
import { getHabitsOverview } from "@/lib/habits";
import { isScheduled } from "@/lib/habit-rules";
import { getUpcomingExams } from "@/lib/jobs";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const { date: dateParam } = await searchParams;
  const today = todayStr();
  const date = isDateStr(dateParam) ? dateParam : today;
  const isToday = date === today;

  const [board, categories, pulse, habits, exams] = await Promise.all([
    getDayBoard(date, isToday),
    getCategories(),
    isToday ? getPrepPulse(today) : Promise.resolve(null),
    // Extras: if either fails to load, Today still shows without it.
    isToday ? getHabitsOverview(today).catch(() => null) : Promise.resolve(null),
    isToday ? getUpcomingExams(today, 4).catch(() => []) : Promise.resolve([]),
  ]);
  // Habits scheduled for today; none if Habits isn't set up yet.
  const todaysHabits = habits?.ready ? habits.active.filter((h) => isScheduled(h.days, today)) : [];

  return (
    <>
      <DayHeader
        date={date}
        today={today}
        trackedSeconds={board.trackedSeconds}
      />
      {isToday && <ReviewPrompt today={today} />}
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
              lastWorked: t.sessions.reduce((m, s) => Math.max(m, Date.parse(s.ended_at ?? s.started_at)), 0),
            }))
            // The most recently paused first; the card shows 3.
            .sort((a, b) => b.lastWorked - a.lastWorked)}
        />
      )}
      {isToday && <TodayExtras habits={todaysHabits} exams={exams} today={today} />}
      <TaskBoard key={date} date={date} today={today} tasks={board.tasks} carriedOver={board.carriedOver} categories={categories} />
    </>
  );
}
