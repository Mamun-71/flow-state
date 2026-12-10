import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { NotFoundContent } from "@/components/not-found-content";

export const metadata: Metadata = { title: "Page not found" };

/** Unknown addresses outside the signed-in app. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center gap-6 px-4 py-10">
      <Logo className="self-center" />
      <NotFoundContent />
    </main>
  );
}
