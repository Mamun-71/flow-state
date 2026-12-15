import type { Metadata } from "next";
import { DayHeader } from "@/components/day-header";
import { NowCard } from "@/components/now-card";
import { PrepPulse } from "@/components/prep-pulse";
import { ReviewPrompt } from "@/components/review-prompt";
import { TaskBoard } from "@/components/task-board";
import { getCategories, getDayBoard } from "@/lib/data";
import { isDateStr, secondsOnDay, todayStr } from "@/lib/dates";
import { getPrepPulse } from "@/lib/pulse";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const { date: dateParam } = await searchParams;
  const today = todayStr();
  const date = isDateStr(dateParam) ? dateParam : today;
  const isToday = date === today;

  const [board, categories, pulse] = await Promise.all([
    getDayBoard(date, isToday),
    getCategories(),
    isToday ? getPrepPulse(today) : Promise.resolve(null),
  ]);

  return (
    <>
      <DayHeader
        date={date}
        today={today}
        trackedSeconds={board.trackedSeconds}
      />
      {isToday && <ReviewPrompt today={today} />}
      {pulse && <PrepPulse pulse={pulse} />}
      <TaskBoard
        key={date}
        date={date}
        today={today}
        tasks={board.tasks}
        carriedOver={board.carriedOver}
        categories={categories}
        now={
          pulse && (
            <section aria-label="Now" className="grid">
              <NowCard
                tasks={[...board.tasks, ...board.carriedOver]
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
            </section>
          )
        }
      />
    </>
  );
}
