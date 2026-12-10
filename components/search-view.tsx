import Link from "next/link";
import { SearchIcon } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { FindIcon, JobsIcon, HabitsIcon, MoneyIcon, NotesIcon, StudyIcon, TodoIcon } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MIN_QUERY } from "@/lib/search-rules";
import type { SearchGroup, SearchModule } from "@/lib/search";

const ICON: Record<SearchModule, typeof StudyIcon> = { tasks: StudyIcon, notes: NotesIcon, todos: TodoIcon, money: MoneyIcon, jobs: JobsIcon, habits: HabitsIcon };

/** One search box across every module; results grouped by where they live. */
export function SearchView({ q, raw, groups }: { q: string; raw: string; groups: SearchGroup[] | null }) {
  const count = groups?.reduce((a, g) => a + g.total, 0) ?? 0;
  return (
    <div className="grid gap-6">
      <PageHeader icon={<FindIcon className="size-6.5" />} title="Search" description="Tasks, notes, to-dos, transactions, jobs and habits" />

      <form action="/search" role="search" className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            name="q"
            defaultValue={raw}
            placeholder="Search everything you've written"
            aria-label="Search everything"
            autoFocus
            autoComplete="off"
            enterKeyHint="search"
            maxLength={100}
            className="h-12 rounded-2xl bg-card pl-10 text-base md:text-base"
          />
        </div>
        <Button type="submit" className="h-12 rounded-2xl px-5">
          Search
        </Button>
      </form>

      {!q ? (
        <p className="text-sm text-muted-foreground">
          {raw.trim() ? `Type at least ${MIN_QUERY} characters.` : "Find a note, a to-do, a transaction or a task by any word in it."}{" "}
          <span className="hidden md:inline">
            Press <kbd className="rounded-md border bg-card px-1.5 py-0.5 font-sans text-xs">Ctrl</kbd> <kbd className="rounded-md border bg-card px-1.5 py-0.5 font-sans text-xs">K</kbd> anywhere to come here.
          </span>
        </p>
      ) : count === 0 ? (
        <div className="rounded-3xl border border-dashed p-8 text-center">
          <p className="font-medium">Nothing matches “{q}”</p>
          <p className="mt-1 text-sm text-muted-foreground">Try a shorter word, or a different spelling.</p>
        </div>
      ) : (
        <div className="grid gap-6">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {count}{groups!.some((g) => g.capped) ? "+" : ""} {count === 1 ? "result" : "results"} for “{q}”
          </p>
          {groups!.map((g) => {
            const Icon = ICON[g.module];
            return (
              <section key={g.module} aria-label={g.label} className="grid gap-2.5">
                <header className="flex items-center gap-2">
                  <Icon className="size-4.5 text-primary" />
                  <h2 className="font-heading text-base font-semibold tracking-tight">{g.label}</h2>
                  <span className="text-sm text-muted-foreground tabular-nums">{g.capped ? `${g.total}+` : g.total}</span>
                  {g.moreHref && (
                    <Link href={g.moreHref} className="ml-auto rounded-md text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
                      See all
                    </Link>
                  )}
                </header>
                <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
                  {g.hits.map((h) => (
                    <li key={h.id}>
                      <Link href={h.href} className="flex gap-3 px-4 py-3 outline-none transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset">
                        <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: h.color ?? "var(--border)" }} aria-hidden="true" />
                        <span className="grid min-w-0 flex-1 gap-0.5">
                          <span className="truncate text-sm font-medium">
                            <Highlight text={h.title} q={q} />
                          </span>
                          {h.snippet && (
                            <span className="line-clamp-2 text-sm text-muted-foreground">
                              {h.snippet.before}
                              {h.snippet.match && <mark className="rounded-sm bg-amber-400/30 px-0.5 text-foreground">{h.snippet.match}</mark>}
                              {h.snippet.after}
                            </span>
                          )}
                          <span className="truncate text-xs text-muted-foreground">{h.meta}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {g.total > g.hits.length && !g.moreHref && (
                  <p className="text-xs text-muted-foreground">Showing the {g.hits.length} most recent. Add another word to narrow it down.</p>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The title with every case-insensitive match marked. */
function Highlight({ text, q }: { text: string; q: string }) {
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: React.ReactNode[] = [];
  let from = 0;
  for (let at = lower.indexOf(needle); at >= 0 && needle; at = lower.indexOf(needle, from)) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(
      <mark key={at} className="rounded-sm bg-amber-400/30 px-0.5 text-foreground">
        {text.slice(at, at + needle.length)}
      </mark>,
    );
    from = at + needle.length;
  }
  parts.push(text.slice(from));
  return <>{parts}</>;
}
