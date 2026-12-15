"use client";

import { useState } from "react";
import { DownloadIcon } from "lucide-react";
import { BACKUP_SNOOZE_COOKIE } from "@/lib/backup-rules";
import { addDays } from "@/lib/dates";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A gentle nudge to download a full backup; "Later" hides it for a week on this device. */
export function BackupReminder({ daysSince, today, className }: { daysSince: number | null; today: string; className?: string }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  function later() {
    document.cookie = `${BACKUP_SNOOZE_COOKIE}=${addDays(today, 7)}; path=/; max-age=${8 * 86400}; samesite=lax`;
    setHidden(true);
  }

  return (
    <div role="status" className={cn("flex flex-wrap items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-sm", className)}>
      <DownloadIcon className="size-4.5 shrink-0 text-primary" aria-hidden="true" />
      <p className="min-w-[min(100%,15rem)] flex-1">
        <span className="font-medium">{daysSince === null ? "No backup on this device yet." : `Last backup was ${daysSince} days ago.`}</span>{" "}
        <span className="text-muted-foreground">Download one to keep a copy of everything.</span>
      </p>
      <div className="flex items-center gap-1">
        <a href="/api/export?format=json" download onClick={() => setHidden(true)} className={cn(buttonVariants({ size: "sm" }), "h-8")}>
          Download backup
        </a>
        <Button variant="ghost" size="sm" className="h-8" onClick={later} title="Remind me in a week">
          Later
        </Button>
      </div>
    </div>
  );
}
