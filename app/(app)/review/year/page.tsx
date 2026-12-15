import type { Metadata } from "next";
import { YearReviewView } from "@/components/year-review-view";
import { getYearReview } from "@/lib/year-review";
import { parseCalendarYear, todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Year in review" };

export default async function YearReviewPage({ searchParams }: PageProps<"/review/year">) {
  const { year: yearParam } = await searchParams;
  const today = todayStr();
  const thisYear = Number(today.slice(0, 4));
  // Years from 2026 up to this one; a year still to come has nothing to review.
  const picked = parseCalendarYear(yearParam, today);
  const year = picked && picked <= thisYear ? picked : thisYear;
  const review = await getYearReview(year, today);
  return <YearReviewView review={review} today={today} />;
}
