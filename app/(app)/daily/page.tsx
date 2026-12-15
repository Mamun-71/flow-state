import type { Metadata } from "next";
import { DailyReviewView } from "@/components/daily-review-view";
import { getDailyReview } from "@/lib/daily";
import { todayStr } from "@/lib/dates";

export const metadata: Metadata = { title: "Daily review" };

export default async function DailyReviewPage() {
  const review = await getDailyReview(todayStr());
  return <DailyReviewView review={review} />;
}
