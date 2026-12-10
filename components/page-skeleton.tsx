import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** What sits under the ledger band while a page loads. Each matches that page's real layout. */
export type SkeletonBody = "today" | "calendar" | "list" | "board" | "split" | "cards" | "settings" | "stats";

/**
 * A loading screen shaped like the page it stands in for: the header, the ledger band
 * (one big figure, three smaller ones), then the page's own body. Nothing jumps when it loads.
 */
export function PageSkeleton({ body, ledger = true, narrow = false }: { body: SkeletonBody; ledger?: boolean; narrow?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Loading" className={cn("grid gap-6", narrow && "mx-auto max-w-3xl")}>
      {body === "today" ? <DayHeaderSkeleton /> : <HeaderSkeleton />}
      {ledger && <LedgerSkeleton />}
      <Body kind={body} />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

function HeaderSkeleton() {
  return (
    <div className="flex items-center gap-3.5">
      <Skeleton className="size-12 rounded-2xl bg-foreground/[0.07]" />
      <div className="grid gap-2">
        <Skeleton className="h-7 w-44 bg-foreground/[0.07] md:h-8" />
        <Skeleton className="h-4 w-64 max-w-[60vw] bg-foreground/[0.07]" />
      </div>
    </div>
  );
}

function DayHeaderSkeleton() {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="grid gap-2.5">
        <Skeleton className="h-4 w-40 bg-foreground/[0.07]" />
        <Skeleton className="h-10 w-56 bg-foreground/[0.07] md:h-12" />
      </div>
      <Skeleton className="h-10 w-64 rounded-xl bg-foreground/[0.07]" />
    </div>
  );
}

/** The ledger band: a wide first entry with the big number, then three divided entries. */
function LedgerSkeleton() {
  return (
    <div className="grid grid-cols-3 overflow-hidden rounded-3xl border bg-card lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
      <div className="col-span-3 grid gap-3 p-5 md:p-6 lg:col-span-1">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-12 w-36" />
        <Skeleton className="h-3 w-44" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className={cn("grid content-start gap-3 border-t p-3 sm:p-5 md:p-6 lg:border-t-0 lg:border-l", i > 0 && "border-l")}>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

function Rows({ n, className }: { n: number; className?: string }) {
  return (
    <div className={cn("divide-y overflow-hidden rounded-2xl border bg-card", className)}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="size-8 shrink-0 rounded-full" />
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-4" style={{ width: `${45 + ((i * 17) % 35)}%` }} />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  );
}

function Body({ kind }: { kind: SkeletonBody }) {
  switch (kind) {
    case "today":
      return (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Skeleton className="h-40 rounded-3xl" />
            <Skeleton className="h-40 rounded-3xl" />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="grid content-start gap-2.5 rounded-3xl border bg-card p-3">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-20 rounded-2xl" />
                <Skeleton className="h-20 rounded-2xl" />
              </div>
            ))}
          </div>
        </>
      );
    case "calendar":
      return (
        <div className="rounded-3xl border bg-card p-2 sm:p-4">
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {Array.from({ length: 35 }, (_, i) => (
              <Skeleton key={i} className="aspect-square rounded-xl sm:aspect-auto sm:h-24 sm:rounded-2xl" />
            ))}
          </div>
        </div>
      );
    case "list":
      return (
        <>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <Skeleton className="h-10 w-80 max-w-full rounded-xl bg-foreground/[0.07]" />
            <Skeleton className="h-10 rounded-xl bg-foreground/[0.07] md:ml-auto md:w-64" />
          </div>
          <Rows n={6} />
          <Rows n={3} />
        </>
      );
    case "board":
      return (
        <>
          <Skeleton className="h-12 rounded-2xl bg-foreground/[0.07]" />
          <div className="grid gap-4 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-6">
            <div className="hidden gap-1.5 md:grid md:content-start">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-10 rounded-xl" />
              ))}
            </div>
            <Rows n={5} />
          </div>
        </>
      );
    case "split":
      return (
        <div className="grid gap-4 md:grid-cols-[19rem_minmax(0,1fr)] md:gap-6">
          <div className="grid content-start gap-3">
            <Skeleton className="h-11 rounded-xl bg-foreground/[0.07]" />
            <Skeleton className="h-9 rounded-xl bg-foreground/[0.07]" />
            <Rows n={4} />
          </div>
          <Skeleton className="hidden min-h-[60dvh] rounded-3xl md:block" />
        </div>
      );
    case "cards":
      return (
        <>
          <div className="grid gap-3 lg:grid-cols-3">
            <Skeleton className="h-40 rounded-3xl lg:col-span-2" />
            <Skeleton className="h-40 rounded-3xl" />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-44 rounded-2xl" />
            ))}
          </div>
        </>
      );
    case "settings":
      return (
        <div className="divide-y overflow-hidden rounded-3xl border bg-card">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="grid gap-4 p-5 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8 md:p-6">
              <div className="grid content-start gap-2">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-3 w-40" />
              </div>
              <Skeleton className="h-10 rounded-xl" />
            </div>
          ))}
        </div>
      );
    case "stats":
      return (
        <>
          <Skeleton className="h-48 rounded-3xl" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-64 rounded-3xl" />
            <Skeleton className="h-64 rounded-3xl" />
          </div>
        </>
      );
  }
}
