import { formatClock } from "@/lib/time";
import { cn } from "@/lib/utils";

// Driven by the timer's once-a-second tick (not CSS animations), so the clock visibly
// lives even when the device asks for reduced motion and animations are switched off.

/** h:mm:ss with colons that blink once a second, like a digital clock. */
export function LiveClock({ seconds, className }: { seconds: number; className?: string }) {
  const on = Math.floor(seconds) % 2 === 0;
  const parts = formatClock(seconds).split(":");
  return (
    <span className={className} aria-label={formatClock(seconds)}>
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && (
            <span className={cn("transition-opacity duration-300", on ? "opacity-100" : "opacity-25")} aria-hidden="true">
              :
            </span>
          )}
          <span aria-hidden="true">{part}</span>
        </span>
      ))}
    </span>
  );
}

/** A dot that blinks with the seconds. */
export function LiveDot({ seconds, className }: { seconds: number; className?: string }) {
  const on = Math.floor(seconds) % 2 === 0;
  return (
    <span className={cn("relative flex size-2.5 shrink-0", className)} aria-hidden="true">
      <span className={cn("absolute inset-0 rounded-full bg-status-progress transition-all duration-500", on ? "scale-[2.2] opacity-0" : "scale-100 opacity-40")} />
      <span className={cn("relative size-2.5 rounded-full bg-status-progress transition-opacity duration-300", on ? "opacity-100" : "opacity-60")} />
    </span>
  );
}

/** Fills across each minute, one step per second, then starts again. */
export function SecondsBar({ seconds, className }: { seconds: number; className?: string }) {
  const s = Math.floor(seconds) % 60;
  return (
    <div className={cn("h-1 overflow-hidden bg-muted", className)} aria-hidden="true">
      <div
        className={cn("h-full rounded-r-full bg-status-progress", s === 0 ? "transition-none" : "transition-[width] duration-1000 ease-linear")}
        style={{ width: `${((s + 1) / 60) * 100}%` }}
      />
    </div>
  );
}
