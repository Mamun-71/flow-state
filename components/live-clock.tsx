import { cn } from "@/lib/utils";

/**
 * A dot that blinks with the seconds. Driven by the timer's once-a-second tick (not a
 * CSS animation), so it still blinks when the device turns animations off.
 */
export function LiveDot({ seconds, className }: { seconds: number; className?: string }) {
  const on = Math.floor(seconds) % 2 === 0;
  return (
    <span className={cn("relative flex size-2.5 shrink-0", className)} aria-hidden="true">
      <span className={cn("absolute inset-0 rounded-full bg-status-progress transition-all duration-500", on ? "scale-[2.2] opacity-0" : "scale-100 opacity-40")} />
      <span className={cn("relative size-2.5 rounded-full bg-status-progress transition-opacity duration-300", on ? "opacity-100" : "opacity-60")} />
    </span>
  );
}
