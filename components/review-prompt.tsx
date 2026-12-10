import Link from "next/link";
import { ReviewIcon } from "@/components/icons";
import { addDays, weekStart } from "@/lib/dates";
import { weekLabel } from "@/lib/review-rules";

/** On Fridays (a new week), a quiet nudge to look back at the week that just ended. */
export function ReviewPrompt({ today }: { today: string }) {
  if (weekStart(today) !== today) return null;
  const start = addDays(today, -7);
  return (
    <Link
      href="/review"
      className="mt-6 flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 outline-none transition-colors hover:border-foreground/20 hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <ReviewIcon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">Last week is done. See how it went.</span>
        <span className="block text-xs text-muted-foreground">Weekly review for {weekLabel(start, addDays(start, 6))}</span>
      </span>
      <span className="text-sm font-medium text-primary">Open review</span>
    </Link>
  );
}
