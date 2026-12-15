import type { Metadata } from "next";
import Link from "next/link";
import { DownloadIcon, KeyRoundIcon, LogOutIcon, ShieldCheckIcon } from "lucide-react";
import { signOut } from "@/actions/auth";
import { ThemePicker } from "@/components/theme-picker";
import { RestoreBackup } from "@/components/restore-backup";
import { DbStepsList } from "@/components/db-steps-list";
import { getDbSteps } from "@/lib/db-steps";
import { ProfileForm } from "@/components/profile-form";
import { PageHeader } from "@/components/page-header";
import { SettingsIcon, UsersIcon } from "@/components/icons";
import { getCurrentProfile } from "@/lib/data";
import { Button, buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { SESSION_MAX_AGE_DAYS, sessionDaysLeft } from "@/lib/auth-config";
import { TZ, formatDate, todayStr } from "@/lib/dates";
import { cookies } from "next/headers";
import { BACKUP_SNOOZE_COOKIE, LAST_BACKUP_COOKIE, backupDue } from "@/lib/backup-rules";
import { BackupReminder } from "@/components/backup-reminder";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const daysLeft = sessionDaysLeft(claims);
  const [profile, steps, cookieStore] = await Promise.all([getCurrentProfile(), getDbSteps(), cookies()]);
  const lastBackup = cookieStore.get(LAST_BACKUP_COOKIE)?.value;
  const backup = backupDue(lastBackup, cookieStore.get(BACKUP_SNOOZE_COOKIE)?.value, todayStr());
  const pendingSteps = steps.filter((st) => st.state === "missing").length;

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <PageHeader icon={<SettingsIcon className="size-6.5" />} title="Settings" description="Profile, appearance, backup and account." />

      {profile?.role === "super_admin" && (
        <Link
          href="/admin/users"
          className="flex items-center gap-3 rounded-2xl border bg-card p-4 outline-none transition-colors hover:border-foreground/20 hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <UsersIcon className="size-5.5" />
          </span>
          <span className="flex-1">
            <span className="block font-medium">Manage users</span>
            <span className="block text-sm text-muted-foreground">See every user&apos;s totals and add new accounts.</span>
          </span>
          <ShieldCheckIcon className="size-5 text-primary" aria-hidden="true" />
        </Link>
      )}

      {backup.due && <BackupReminder daysSince={backup.daysSince} today={todayStr()} />}

      {pendingSteps > 0 && (
        <a
          href="#database"
          className="flex items-center gap-3 rounded-2xl border border-status-over/40 bg-status-over/10 p-4 text-sm outline-none transition-colors hover:bg-status-over/15 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex-1">
            <span className="block font-medium">
              {pendingSteps} database {pendingSteps === 1 ? "step" : "steps"} still to run
            </span>
            <span className="block text-muted-foreground">Some features stay hidden until then. See which ones below.</span>
          </span>
        </a>
      )}

      <div className="divide-y overflow-hidden rounded-3xl border bg-card">
      <Section title="Profile">
        <ProfileForm displayName={profile?.display_name ?? ""} />
        <Link href="/reset-password" className={cn(buttonVariants({ variant: "outline" }), "mt-4 h-9")}>
          <KeyRoundIcon /> Change password
        </Link>
      </Section>

      <Section title="Appearance" description="Follows your system setting unless you pick one.">
        <ThemePicker />
      </Section>

      <Section id="backup" title="Backup" description="Download everything you've saved, in every module, or bring back items from an earlier backup.">
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <a href="/api/export?format=json" className={cn(buttonVariants(), "h-9 w-fit")} download>
              <DownloadIcon /> Full backup (JSON)
            </a>
            <p className={cn("text-xs", backup.due ? "font-medium text-status-over" : "text-muted-foreground")}>
              {backup.daysSince === null
                ? "No full backup on this device yet."
                : `Last full backup on this device: ${formatDate(lastBackup!, "d MMM yyyy")}${backup.daysSince === 0 ? " (today)" : `, ${backup.daysSince} ${backup.daysSince === 1 ? "day" : "days"} ago`}.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Spreadsheets (CSV)">
            {[
              ["tasks", "Tasks"],
              ["sessions", "Study sessions"],
              ["transactions", "Transactions"],
              ["todos", "To-dos"],
              ["notes", "Notes"],
              ["jobs", "Job applications"],
            ].map(([table, label]) => (
              <a key={table} href={`/api/export?format=csv&table=${table}`} className={cn(buttonVariants({ variant: "outline" }), "h-9")} download>
                <DownloadIcon /> {label} (CSV)
              </a>
            ))}
          </div>
          <div className="grid gap-2 border-t pt-4">
            <p className="text-sm font-medium">Restore</p>
            <RestoreBackup />
          </div>
        </div>
      </Section>

      <Section id="database" title="Database" description="The one-time steps in the supabase folder, and which have been run.">
        <DbStepsList steps={steps} />
      </Section>

      <Section title="Account">
        <dl className="grid gap-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Signed in as</dt>
            <dd className="truncate">{profile?.email ?? String(claims?.email ?? "")}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Role</dt>
            <dd className="inline-flex items-center gap-1">
              {profile?.role === "super_admin" ? (
                <>
                  <ShieldCheckIcon className="size-4 text-primary" aria-hidden="true" /> Super admin
                </>
              ) : (
                "User"
              )}
            </dd>
          </div>
          {daysLeft !== null && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Session on this device</dt>
              <dd>
                {daysLeft} {daysLeft === 1 ? "day" : "days"} left of {SESSION_MAX_AGE_DAYS}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Time zone</dt>
            <dd>{TZ}</dd>
          </div>
        </dl>
        <form action={signOut} className="mt-4">
          <Button type="submit" variant="outline" className="h-9">
            <LogOutIcon /> Sign out
          </Button>
        </form>
      </Section>
      </div>
    </div>
  );
}

function Section({ id, title, description, children }: { id?: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-label={title} className="scroll-mt-20 grid gap-4 p-5 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8 md:p-6">
      <div>
        <h2 className="font-heading text-lg font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
