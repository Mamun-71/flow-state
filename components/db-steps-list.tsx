import { CheckCircle2Icon, CircleAlertIcon, CircleHelpIcon, ExternalLinkIcon } from "lucide-react";
import type { DbStep } from "@/lib/db-steps";
import { cn } from "@/lib/utils";

/** The project's SQL editor, from the public Supabase URL (https://<ref>.supabase.co). */
function sqlEditorUrl(): string | null {
  const ref = /^https:\/\/([a-z0-9]+)\.supabase\.co/.exec(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")?.[1];
  return ref ? `https://supabase.com/dashboard/project/${ref}/sql/new` : null;
}

/** Every database step with whether it has been run, and what to do about the rest. */
export function DbStepsList({ steps }: { steps: DbStep[] }) {
  const missing = steps.filter((s) => s.state === "missing");
  const editor = sqlEditorUrl();

  return (
    <div className="grid gap-3">
      <p className={cn("text-sm", missing.length ? "font-medium text-status-over" : "text-muted-foreground")}>
        {missing.length === 0
          ? `All ${steps.length} steps are done.`
          : `${missing.length} ${missing.length === 1 ? "step" : "steps"} still to run. Open each file from the supabase folder, paste it in the SQL editor and press Run, in this order.`}
      </p>
      <ol className="divide-y overflow-hidden rounded-2xl border">
        {steps.map((s) => (
          <li key={s.file} className={cn("flex items-center gap-3 px-3.5 py-2.5", s.state === "missing" && "bg-status-over/[0.06]")}>
            {s.state === "done" ? (
              <CheckCircle2Icon className="size-4.5 shrink-0 text-status-done" aria-hidden="true" />
            ) : s.state === "missing" ? (
              <CircleAlertIcon className="size-4.5 shrink-0 text-status-over" aria-hidden="true" />
            ) : (
              <CircleHelpIcon className="size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-xs">{s.file}</p>
              <p className="truncate text-xs text-muted-foreground">{s.what}</p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                s.state === "done" && "bg-status-done/12 text-status-done",
                s.state === "missing" && "bg-status-over/15 text-foreground",
                s.state === "unknown" && "bg-muted text-muted-foreground",
              )}
            >
              {s.state === "done" ? "Done" : s.state === "missing" ? "Run this" : "Couldn't check"}
            </span>
          </li>
        ))}
      </ol>
      {missing.length > 0 && editor && (
        <a
          href={editor}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Open the Supabase SQL editor <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
