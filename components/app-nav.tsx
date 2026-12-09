"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/logo";
import { CalendarIcon, CategoriesIcon, HabitsIcon, JobsIcon, SettingsIcon, StatsIcon, TasksIcon, TodayIcon, UsersIcon } from "@/components/icons";
import { MoreHorizontalIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Today", icon: TodayIcon },
  { href: "/habits", label: "Habits", icon: HabitsIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/tasks", label: "Tasks", icon: TasksIcon },
  { href: "/jobs", label: "Jobs", icon: JobsIcon },
  { href: "/stats", label: "Stats", icon: StatsIcon },
  { href: "/categories", label: "Categories", icon: CategoriesIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

const ADMIN_LINK = { href: "/admin/users", label: "Users", icon: UsersIcon };

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppHeader({ isAdmin, name }: { isAdmin: boolean; name: string }) {
  const pathname = usePathname();
  const links = isAdmin ? [...LINKS, ADMIN_LINK] : LINKS;

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-border/70 bg-background/80 backdrop-blur-xl supports-backdrop-filter:bg-background/65">
      <div className="mx-auto flex h-full max-w-6xl items-center gap-6 px-4 md:px-6">
        <Link href="/" className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-0.5 rounded-2xl border border-border/70 bg-card/60 p-1 shadow-xs md:flex">
          {links.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                title={label}
                className={cn(
                  "relative flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-sm text-muted-foreground transition-all duration-200 outline-none hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                  active && "bg-primary/10 font-medium text-primary shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--primary)_18%,transparent)] hover:bg-primary/15 hover:text-primary",
                )}
              >
                <Icon className="size-4.5 shrink-0" />
                <span className="sr-only xl:not-sr-only">{label}</span>
              </Link>
            );
          })}
        </nav>
        <Link
          href="/settings"
          className="ml-auto flex items-center gap-2.5 rounded-full py-1 pr-1 pl-3 text-sm text-muted-foreground outline-none transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={`Signed in as ${name}`}
        >
          <span className="hidden max-w-48 truncate sm:inline md:hidden">{name}</span>
          <span
            className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-primary to-[oklch(0.62_0.17_320)] text-xs font-semibold text-primary-foreground uppercase shadow-sm"
            aria-hidden="true"
          >
            {name.trim().charAt(0) || "?"}
          </span>
        </Link>
      </div>
    </header>
  );
}

/** On a phone the bar holds four main pages; "More" lists every other page. */
const MOBILE_MAIN = ["/", "/habits", "/tasks", "/calendar"];

export function BottomNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const main = LINKS.filter((l) => MOBILE_MAIN.includes(l.href));
  const more = [...LINKS.filter((l) => !MOBILE_MAIN.includes(l.href)), ...(isAdmin ? [ADMIN_LINK] : [])];
  const moreActive = more.some((l) => isActive(pathname, l.href));
  const tab = "group flex h-full w-full min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] text-muted-foreground transition-colors outline-none focus-visible:bg-muted";
  const pill = (active: boolean) => cn("flex h-7 w-12 items-center justify-center rounded-full transition-all duration-300", active && "bg-primary/12");

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="grid h-16 grid-cols-5">
        {main.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={cn(tab, active && "font-medium text-primary")}>
                <span className={pill(active)}>
                  <Icon className={cn("size-5.5 transition-transform duration-300", active && "scale-110")} />
                </span>
                <span className="max-w-full truncate px-0.5">{label}</span>
              </Link>
            </li>
          );
        })}
        <li>
          <DropdownMenu>
            <DropdownMenuTrigger render={<button type="button" className={cn(tab, moreActive && "font-medium text-primary")} aria-label="More pages" />}>
              <span className={pill(moreActive)}>
                <MoreHorizontalIcon className="size-5.5" />
              </span>
              <span>More</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="end" sideOffset={8} className="w-52">
              {more.map(({ href, label, icon: Icon }) => (
                <DropdownMenuItem
                  key={href}
                  render={<Link href={href} />}
                  className={cn("h-11 gap-3 text-base", isActive(pathname, href) && "text-primary")}
                >
                  <Icon className="size-5" />
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </li>
      </ul>
    </nav>
  );
}
