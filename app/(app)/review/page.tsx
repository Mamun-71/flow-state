import type { Metadata } from "next";
import { ReviewView } from "@/components/review-view";
import { getWeeklyReview } from "@/lib/review";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Weekly review" };

export default async function ReviewPage({ searchParams }: PageProps<"/review">) {
  const { week } = await searchParams;
  const today = todayStr();
  const review = await getWeeklyReview(week, today);
  return <ReviewView review={review} today={today} />;
}
