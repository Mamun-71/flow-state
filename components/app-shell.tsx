"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { MenuIcon, PanelLeftCloseIcon, PanelLeftOpenIcon, XIcon } from "lucide-react";
import { Logo } from "@/components/logo";
import { FindIcon, TodayIcon, HabitsIcon, MoneyIcon, NotesIcon, ReviewIcon, SettingsIcon, StudyIcon, TodoIcon, UsersIcon } from "@/components/icons";
import { MODULES, isLinkActive, moduleOf, type ModuleDef, type ModuleId } from "@/lib/modules";
import { cn } from "@/lib/utils";

const MODULE_ICONS: Record<ModuleId, (p: { className?: string }) => React.ReactNode> = {
  study: StudyIcon,
  money: MoneyIcon,
  habits: HabitsIcon,
  todo: TodoIcon,
  notes: NotesIcon,
};

// Remembered per browser: whether the desktop sidebar is collapsed to icons.
const COLLAPSE_KEY = "flowstate:sidebar-collapsed";
const listeners = new Set<() => void>();
function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}
function setCollapsed(value: boolean) {
  try {
    localStorage.setItem(COLLAPSE_KEY, value ? "1" : "0");
  } catch {}
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * The app frame: a left sidebar of modules on desktop; on a phone, a slim top bar,
 * module sub-tabs and a bottom tab bar. Sets data-module so each module's accent
 * colour flows through every component inside it.
 */
export function AppShell({
  isAdmin,
  name,
  timer,
  children,
}: {
  isAdmin: boolean;
  name: string;
  timer: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const current = moduleOf(pathname);
  const collapsed = useSyncExternalStore(subscribe, readCollapsed, () => false);
  const mod = MODULES.find((m) => m.id === current);
  useSearchShortcut();

  return (
    <div data-module={current ?? "study"} className="flex min-h-dvh">
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border/70 bg-sidebar/80 backdrop-blur-xl transition-[width] duration-300 md:flex",
          collapsed ? "w-[76px]" : "w-64",
        )}
        aria-label="Sidebar"
      >
        <SidebarContent isAdmin={isAdmin} name={name} collapsed={collapsed} pathname={pathname} />
      </aside>

      <div className="module-glow flex min-w-0 flex-1 flex-col">
        <MobileTopBar isAdmin={isAdmin} name={name} pathname={pathname} title={mod?.label ?? (pathname.startsWith("/admin") ? "Users" : pathname.startsWith("/daily") ? "Daily review" : pathname.startsWith("/review/year") ? "Year in review" : pathname.startsWith("/review") ? "Weekly review" : pathname.startsWith("/search") ? "Search" : "Settings")} />
        {mod?.children && <ModuleTabs mod={mod} pathname={pathname} />}
        {timer}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-40 md:px-8 md:pt-9 md:pb-16">{children}</main>
      </div>

      <MobileTabBar pathname={pathname} current={current} />
    </div>
  );
}

function SidebarContent({
  isAdmin,
  name,
  collapsed,
  pathname,
  onNavigate,
}: {
  isAdmin: boolean;
  name: string;
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
}) {
  const current = moduleOf(pathname);
  const footer = [
    { href: "/search", label: "Search", icon: FindIcon },
    { href: "/daily", label: "Daily review", icon: TodayIcon },
    { href: "/review", label: "Weekly review", icon: ReviewIcon },
    { href: "/settings", label: "Settings", icon: SettingsIcon },
    ...(isAdmin ? [{ href: "/admin/users", label: "Users", icon: UsersIcon }] : []),
  ];

  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-16 items-center", collapsed ? "justify-center px-2" : "px-5")}>
        <Link href="/" onClick={onNavigate} className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50" aria-label="DaybookLife home">
          <Logo withText={!collapsed} />
        </Link>
      </div>

      <nav aria-label="Modules" className="flex-1 overflow-y-auto px-3 pt-2">
        <ul className="grid gap-1">
          {MODULES.map((m) => (
            <ModuleItem key={m.id} mod={m} active={current === m.id} collapsed={collapsed} pathname={pathname} onNavigate={onNavigate} />
          ))}
        </ul>
      </nav>

      <div className="grid gap-1 border-t border-border/70 px-3 py-3">
        {footer.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              title={collapsed ? label : undefined}
              className={cn(
                "flex h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                collapsed && "justify-center px-0",
                active && "bg-muted font-medium text-foreground",
              )}
            >
              <Icon className="size-5 shrink-0" />
              {!collapsed && label}
            </Link>
          );
        })}
        <div className={cn("mt-1 flex items-center gap-2.5 rounded-xl px-2 py-1.5", collapsed && "flex-col px-0")}>
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#1d2b4c] font-heading text-sm font-semibold text-[#f3efe3] ring-1 ring-border"
            aria-hidden="true"
          >
            {name.trim().charAt(0).toUpperCase() || "?"}
          </span>
          {!collapsed && <span className="min-w-0 flex-1 truncate text-sm">{name}</span>}
          {!onNavigate && (
            <button
              type="button"
              onClick={() => setCollapsed(!collapsed)}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpenIcon className="size-4.5" /> : <PanelLeftCloseIcon className="size-4.5" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ModuleItem({
  mod,
  active,
  collapsed,
  pathname,
  onNavigate,
}: {
  mod: ModuleDef;
  active: boolean;
  collapsed: boolean;
  pathname: string;
  onNavigate?: () => void;
}) {
  const Icon = MODULE_ICONS[mod.id];
  const siblings = mod.children?.map((c) => c.href) ?? [];

  return (
    // Each item carries its own module colour, active or not.
    <li data-module={mod.id}>
      <Link
        href={mod.href}
        onClick={onNavigate}
        aria-current={active && pathname === mod.href ? "page" : undefined}
        title={collapsed ? mod.label : undefined}
        className={cn(
          "group flex h-11 items-center gap-3 rounded-xl px-2 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted/70 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
          collapsed && "justify-center px-0",
          active && "bg-primary/10 font-semibold text-foreground hover:bg-primary/12",
        )}
      >
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-lg text-primary transition-colors",
            active ? "bg-primary text-primary-foreground" : "bg-primary/10",
          )}
        >
          <Icon className="size-[18px]" />
        </span>
        {!collapsed && <span className="truncate">{mod.label}</span>}
      </Link>
      {active && !collapsed && mod.children && (
        <ul className="mt-1 mb-2 ml-[1.6rem] grid gap-0.5 border-l border-primary/25 pl-3">
          {mod.children.map((c) => {
            const on = isLinkActive(pathname, c.href, siblings);
            return (
              <li key={c.href}>
                <Link
                  href={c.href}
                  onClick={onNavigate}
                  aria-current={on ? "page" : undefined}
                  className={cn(
                    "relative flex h-8 items-center rounded-lg px-2.5 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
                    on && "font-medium text-primary",
                  )}
                >
                  {on && <span className="absolute top-1/2 -left-[13.5px] h-4 w-0.5 -translate-y-1/2 rounded-full bg-primary" aria-hidden="true" />}
                  {c.label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

function MobileTopBar({ isAdmin, name, pathname, title }: { isAdmin: boolean; name: string; pathname: string; title: string }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-border/70 bg-background/85 px-3 backdrop-blur-xl md:hidden">
      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Trigger
          className="flex size-10 items-center justify-center rounded-xl text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Open menu"
        >
          <MenuIcon className="size-5" />
        </DialogPrimitive.Trigger>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/30 backdrop-blur-xs data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
          <DialogPrimitive.Popup className="fixed inset-y-0 left-0 z-50 w-[min(18rem,85vw)] border-r bg-sidebar shadow-xl outline-none data-open:animate-in data-open:slide-in-from-left data-closed:animate-out data-closed:slide-out-to-left">
            <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>
            <DialogPrimitive.Close
              className="absolute top-3 right-3 flex size-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
              aria-label="Close menu"
            >
              <XIcon className="size-4.5" />
            </DialogPrimitive.Close>
            <SidebarContent isAdmin={isAdmin} name={name} collapsed={false} pathname={pathname} onNavigate={() => setOpen(false)} />
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <Logo withText={false} />
      <span className="font-heading text-base font-semibold tracking-tight">{title}</span>
      <Link
        href="/search"
        className="ml-auto flex size-10 items-center justify-center rounded-xl text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label="Search"
      >
        <FindIcon className="size-5" />
      </Link>
      <Link
        href="/settings"
        className="flex size-9 items-center justify-center rounded-full bg-[#1d2b4c] font-heading text-sm font-semibold text-[#f3efe3] ring-1 ring-border outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        aria-label={`Settings (signed in as ${name})`}
      >
        {name.trim().charAt(0).toUpperCase() || "?"}
      </Link>
    </header>
  );
}

/** Phone: the module's pages as scrollable tabs (Study: Today, Calendar, Tasks…). */
function ModuleTabs({ mod, pathname }: { mod: ModuleDef; pathname: string }) {
  const siblings = mod.children!.map((c) => c.href);
  return (
    <nav aria-label={`${mod.label} pages`} className="sticky top-14 z-30 border-b border-border/60 bg-background/85 backdrop-blur-xl md:hidden">
      <ul className="flex gap-1 overflow-x-auto px-3 py-2 [scrollbar-width:none]">
        {mod.children!.map((c) => {
          const on = isLinkActive(pathname, c.href, siblings);
          return (
            <li key={c.href} className="shrink-0">
              <Link
                href={c.href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-8 items-center rounded-full px-3.5 text-sm whitespace-nowrap text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  on ? "bg-primary font-medium text-primary-foreground shadow-sm" : "bg-muted/60",
                )}
              >
                {c.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MobileTabBar({ pathname, current }: { pathname: string; current: ModuleId | null }) {
  return (
    <nav
      aria-label="Modules"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <ul className="grid h-16 grid-cols-5">
        {MODULES.map((m) => {
          const Icon = MODULE_ICONS[m.id];
          const active = current === m.id;
          return (
            <li key={m.id} data-module={m.id}>
              <Link
                href={m.href}
                aria-current={active && pathname === m.href ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 text-[11px] text-muted-foreground transition-colors outline-none focus-visible:bg-muted",
                  active && "font-semibold text-primary",
                )}
              >
                <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-all duration-300", active && "bg-primary/14")}>
                  <Icon className={cn("size-[22px] transition-transform duration-300", active && "scale-110")} />
                </span>
                {m.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Ctrl+K (or Cmd+K), or "/" outside a text field, opens Search from anywhere. */
function useSearchShortcut() {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey) return;
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      const combo = (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "k";
      const slash = e.key === "/" && !e.ctrlKey && !e.metaKey && !typing;
      if (!combo && !slash) return;
      e.preventDefault();
      if (window.location.pathname === "/search") {
        const box = document.querySelector<HTMLInputElement>('input[name="q"]');
        box?.focus();
        box?.select();
      } else router.push("/search");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
}
