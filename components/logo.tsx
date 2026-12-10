import { cn } from "@/lib/utils";

/**
 * DaybookLife's mark: a page shaped like a "D" on an ink-blue cover, with a ribbon
 * bookmark hanging over it: the ribbon marks today's page. Fixed brand colours, so it
 * reads the same in every module and in both themes.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7 shrink-0", className)} aria-hidden="true">
      <rect width="32" height="32" rx="8.5" fill="#1d2b4c" />
      {/* the page, cut as a D: straight spine on the left, rounded fore-edge on the right */}
      <path d="M8 7.25h8a8.75 8.75 0 0 1 0 17.5H8z" fill="#f3efe3" />
      {/* two ruled lines of writing */}
      <path d="M16.25 13.1h3.75M16.25 16.9h4.25M16.25 20.7h2.5" stroke="#1d2b4c" strokeOpacity=".38" strokeWidth="1.3" strokeLinecap="round" />
      {/* the ribbon, hanging past the page with a notched tail */}
      <path d="M10.75 4.25h3.5v22.5l-1.75-1.9-1.75 1.9z" fill="#f2a93b" />
    </svg>
  );
}

export function Logo({ className, withText = true }: { className?: string; withText?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      {withText && (
        <span className="font-heading text-[1.05rem] leading-none tracking-[-0.02em]">
          <span className="font-bold">Daybook</span>
          <span className="font-normal">Life</span>
        </span>
      )}
    </span>
  );
}
