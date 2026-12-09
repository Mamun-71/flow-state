import { AppShell } from "@/components/app-shell";
import { TimerBar } from "@/components/timer-bar";
import { TimerProvider } from "@/components/timer-provider";
import { TabTitle } from "@/components/tab-title";
import { getCurrentProfile, getTimerState } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [{ running, serverNow, totals }, profile] = await Promise.all([getTimerState(), getCurrentProfile()]);
  const isAdmin = profile?.role === "super_admin";
  const name = profile?.display_name || profile?.email || "";

  return (
    <TimerProvider running={running} serverNow={serverNow} totals={totals}>
      <TabTitle />
      <AppShell isAdmin={isAdmin} name={name} timer={<TimerBar />}>
        {children}
      </AppShell>
    </TimerProvider>
  );
}
