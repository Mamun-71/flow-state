"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};

export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const signedOut = error.message === "Not signed in";
  return (
    <div className="flex flex-col items-center rounded-3xl border bg-card px-6 py-14 text-center md:py-20">
      <p className="font-heading text-xl font-semibold tracking-tight">{online ? "This page didn't load" : "You're offline"}</p>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
        {!online
          ? "Reconnect and try again. Nothing you saved is lost."
          : signedOut
            ? "Your session may have ended. Sign in again to continue."
            : "Usually a brief connection hiccup. Try again in a moment."}
      </p>
      {signedOut ? (
        <Link href="/login" className={cn(buttonVariants(), "mt-5 h-10 rounded-xl px-4")}>
          Sign in
        </Link>
      ) : (
        <Button className="mt-5 h-10 rounded-xl px-4" onClick={() => retry()}>
          Try again
        </Button>
      )}
      {error.digest && <p className="mt-4 font-mono text-[11px] text-muted-foreground/70">Error code {error.digest}</p>}
    </div>
  );
}
