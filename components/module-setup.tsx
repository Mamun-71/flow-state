/** Shown in a module until its database script has been run in Supabase. */
export function ModuleSetup({ file, what }: { file: string; what: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-primary/30 bg-primary/[0.04] p-6 text-sm">
      <p className="font-semibold">One step to turn on {what}</p>
      <p className="mt-1 text-muted-foreground">
        In Supabase → SQL Editor, run <code className="rounded bg-muted px-1.5 py-0.5">supabase/{file}</code> once, then reload this
        page. It only adds new tables; nothing you already have changes.
      </p>
    </div>
  );
}
