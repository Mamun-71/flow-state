import { Logo, LogoMark } from "@/components/logo";
import { HabitsIcon, MoneyIcon, NotesIcon, StudyIcon } from "@/components/icons";

const MODULES = [
  { icon: StudyIcon, title: "Study", text: "Plan tasks, press play, see the hours you really put in." },
  { icon: MoneyIcon, title: "Money", text: "What came in and went out, day by day." },
  { icon: HabitsIcon, title: "Habits", text: "Prayers, water, workouts: a quick check-in each day." },
  { icon: NotesIcon, title: "Notes and to-dos", text: "A page for each day's thoughts and errands." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* The cover of the daybook: ink-blue, faint ruled lines, one ribbon marking today. */}
      <section className="relative hidden overflow-hidden bg-[#1d2b4c] p-12 text-[#f3efe3] lg:flex lg:flex-col">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 2.2rem, #f3efe3 2.2rem calc(2.2rem + 1px))" }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-0 right-[14%] h-[72%] w-14 bg-[#f2a93b] shadow-[0_10px_30px_-8px_rgb(0_0_0/0.5)]"
          style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% calc(100% - 1.6rem), 0 100%)" }}
          aria-hidden="true"
        />
        <Logo className="relative text-lg" />
        <div className="relative mt-auto max-w-lg">
          <h2 className="font-heading text-[2.75rem] leading-[1.05] font-semibold tracking-[-0.03em]">One page for every day.</h2>
          <p className="mt-4 max-w-sm text-[#f3efe3]/70">Your study hours, money, habits and notes, kept together and only for you.</p>
          <ul className="mt-10 grid gap-4">
            {MODULES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#f3efe3]/8 ring-1 ring-[#f3efe3]/12">
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block font-medium">{title}</span>
                  <span className="block text-sm text-[#f3efe3]/60">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Form */}
      <section className="flex flex-col items-center justify-center px-4 py-12">
        <LogoMark className="mb-3 size-12 lg:hidden" />
        <Logo withText className="mb-8 text-lg lg:hidden [&>svg]:hidden" />
        <div className="w-full max-w-sm rounded-3xl border bg-card p-6 shadow-xl shadow-black/5 sm:p-8">{children}</div>
        <p className="mt-6 text-xs text-muted-foreground">Private workspace. Accounts are created by the admin.</p>
      </section>
    </main>
  );
}
