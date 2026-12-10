"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2Icon, FileUpIcon, UploadIcon } from "lucide-react";
import { toast } from "sonner";
import { existingIds, restoreRows } from "@/actions/backup";
import { Button } from "@/components/ui/button";
import { chunkRows, parseBackup, type BackupRow, type ParsedBackup } from "@/lib/backup-rules";
import { formatDate } from "@/lib/dates";
import { safe } from "@/lib/safe";
import { cn } from "@/lib/utils";

type PlanRow = { table: string; label: string; inFile: number; toAdd: BackupRow[] };
type Outcome = { label: string; added: number; skipped: number; reason: string | null };
type State =
  | { step: "idle" }
  | { step: "checking"; fileName: string }
  | { step: "preview"; fileName: string; exportedAt: string | null; plan: PlanRow[]; invalidRows: number }
  | { step: "restoring"; label: string; done: number; total: number }
  | { step: "done"; outcomes: Outcome[] };

const MAX_FILE_BYTES = 50 * 1024 * 1024;

/**
 * Restore from a DaybookLife backup: read the file here, show what it would add, then add only
 * what's missing. Nothing already in the app is changed or deleted.
 */
export function RestoreBackup() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ step: "idle" });

  async function choose(file: File) {
    if (file.size > MAX_FILE_BYTES) return toast.error("That file is too large to be a DaybookLife backup.");
    setState({ step: "checking", fileName: file.name });
    let json: unknown;
    try {
      json = JSON.parse(await file.text());
    } catch {
      setState({ step: "idle" });
      return toast.error("That file isn't a backup (it can't be read as JSON).");
    }
    const parsed = parseBackup(json);
    if (!parsed.ok) {
      setState({ step: "idle" });
      return toast.error(parsed.error);
    }
    const plan = await planRestore(parsed.backup);
    if (!plan) {
      setState({ step: "idle" });
      return toast.error("Couldn't compare the backup with your data. Check your connection and try again.");
    }
    setState({ step: "preview", fileName: file.name, exportedAt: parsed.backup.exportedAt, plan, invalidRows: parsed.backup.invalidRows });
  }

  async function restore(plan: PlanRow[]) {
    const work = plan.filter((p) => p.toAdd.length);
    const total = work.reduce((a, p) => a + p.toAdd.length, 0);
    const outcomes: Outcome[] = [];
    let done = 0;
    for (const p of work) {
      const outcome: Outcome = { label: p.label, added: 0, skipped: 0, reason: null };
      for (const chunk of chunkRows(p.toAdd)) {
        setState({ step: "restoring", label: p.label, done, total });
        const res = await safe(restoreRows(p.table, chunk));
        if (res.ok && res.data) {
          outcome.added += res.data.added;
          outcome.skipped += res.data.skipped;
          outcome.reason ??= res.data.reason;
        } else {
          outcome.skipped += chunk.length;
          outcome.reason ??= res.ok ? null : res.error;
        }
        done += chunk.length;
      }
      outcomes.push(outcome);
    }
    setState({ step: "done", outcomes });
    router.refresh();
    const added = outcomes.reduce((a, o) => a + o.added, 0);
    toast.success(added ? `Restored ${added.toLocaleString()} ${added === 1 ? "item" : "items"}` : "Nothing needed restoring");
  }

  const reset = () => {
    setState({ step: "idle" });
    if (input.current) input.current.value = "";
  };

  return (
    <div className="grid gap-3">
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void choose(file);
        }}
      />

      {state.step === "idle" && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" className="h-9" onClick={() => input.current?.click()}>
            <UploadIcon /> Restore from a backup…
          </Button>
          <p className="text-xs text-muted-foreground">Adds back anything missing. Nothing here is changed or deleted.</p>
        </div>
      )}

      {state.step === "checking" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          <FileUpIcon className="size-4 animate-pulse" /> Reading {state.fileName}…
        </p>
      )}

      {state.step === "preview" && <Preview state={state} onCancel={reset} onRestore={() => void restore(state.plan)} />}

      {state.step === "restoring" && (
        <div className="grid gap-2 rounded-2xl border p-4" aria-live="polite">
          <p className="text-sm font-medium">Restoring {state.label}…</p>
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={state.total} aria-valuenow={state.done}>
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${state.total ? (state.done / state.total) * 100 : 0}%` }} />
          </div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {state.done.toLocaleString()} of {state.total.toLocaleString()}. Keep this page open.
          </p>
        </div>
      )}

      {state.step === "done" && (
        <div className="grid gap-3 rounded-2xl border p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <CheckCircle2Icon className="size-4.5 text-status-done" /> Restore finished
          </p>
          {state.outcomes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Everything in the backup was already here.</p>
          ) : (
            <ul className="grid gap-1.5 text-sm">
              {state.outcomes.map((o) => (
                <li key={o.label} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="min-w-0 flex-1">{o.label}</span>
                  <span className="tabular-nums">{o.added.toLocaleString()} added</span>
                  {o.skipped > 0 && (
                    <span className="w-full text-xs text-muted-foreground">
                      {o.skipped.toLocaleString()} not added{o.reason ? `: ${o.reason.toLowerCase()}` : ""}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Button variant="outline" className="h-9 w-fit" onClick={reset}>
            Done
          </Button>
        </div>
      )}
    </div>
  );
}

function Preview({ state, onCancel, onRestore }: { state: Extract<State, { step: "preview" }>; onCancel: () => void; onRestore: () => void }) {
  const toAdd = state.plan.reduce((a, p) => a + p.toAdd.length, 0);
  const hasJobs = state.plan.some((p) => p.table === "job_applications" && p.toAdd.length);
  return (
    <div className="grid gap-4 rounded-2xl border p-4">
      <div>
        <p className="text-sm font-medium">{state.fileName}</p>
        <p className="text-xs text-muted-foreground">
          {state.exportedAt ? `Backed up ${formatDate(state.exportedAt.slice(0, 10), "d MMMM yyyy")}` : "Backup date unknown"}
        </p>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="pb-1.5 font-normal">What</th>
            <th className="pb-1.5 text-right font-normal">In the file</th>
            <th className="pb-1.5 text-right font-normal">Will add</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {state.plan.map((p) => (
            <tr key={p.table}>
              <td className="py-1.5">{p.label}</td>
              <td className="py-1.5 text-right text-muted-foreground tabular-nums">{p.inFile.toLocaleString()}</td>
              <td className={cn("py-1.5 text-right tabular-nums", p.toAdd.length ? "font-medium" : "text-muted-foreground")}>{p.toAdd.length.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="grid gap-1 text-xs text-muted-foreground">
        <li>Items already here are skipped and left exactly as they are. Nothing is deleted.</li>
        {hasJobs && <li>Restored job applications get new Job# codes, after your current ones.</li>}
        {state.invalidRows > 0 && <li>{state.invalidRows} damaged rows in the file will be ignored.</li>}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button className="h-9" disabled={toAdd === 0} onClick={onRestore}>
          {toAdd === 0 ? "Nothing to restore" : `Restore ${toAdd.toLocaleString()} ${toAdd === 1 ? "item" : "items"}`}
        </Button>
        <Button variant="outline" className="h-9" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

/** For each table in the file: how many rows, and which aren't here yet. */
async function planRestore(backup: ParsedBackup): Promise<PlanRow[] | null> {
  const plan: PlanRow[] = [];
  for (const t of backup.tables) {
    const here = new Set<string>();
    for (let i = 0; i < t.rows.length; i += 200) {
      const res = await safe(existingIds(t.table, t.rows.slice(i, i + 200).map((r) => r.id)));
      if (!res.ok || !res.data) return null;
      for (const id of res.data.ids) here.add(id);
    }
    plan.push({ table: t.table, label: t.label, inFile: t.rows.length, toAdd: t.rows.filter((r) => !here.has(r.id)) });
  }
  return plan;
}
