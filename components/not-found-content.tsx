import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** "This page doesn't exist", with the two ways back that usually help. */
export function NotFoundContent() {
  return (
    <div className="flex flex-col items-center rounded-3xl border bg-card px-6 py-14 text-center md:py-20">
      <p className="font-heading text-6xl leading-none font-semibold tracking-[-0.04em] text-muted-foreground/50 tabular-nums">404</p>
      <h1 className="mt-5 font-heading text-2xl font-semibold tracking-tight">This page doesn&apos;t exist</h1>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">The link may be old, or the address has a typo. Your data is fine.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/" className={cn(buttonVariants(), "h-10 rounded-xl px-4")}>
          Go to Today
        </Link>
        <Link href="/search" className={cn(buttonVariants({ variant: "outline" }), "h-10 rounded-xl px-4")}>
          Search
        </Link>
      </div>
    </div>
  );
}
