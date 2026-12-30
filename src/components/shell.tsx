import Link from "next/link";
import {
  Award, BarChart3, Bell, BookOpen, CalendarCheck, CalendarDays, CalendarRange, ClipboardList, FileText, FolderLock, GraduationCap,
  Home, Image, Inbox, KeyRound, LayoutDashboard, Library, LogOut, Megaphone, PenLine, ScrollText, Search, Settings, ShieldCheck, UserCog, Users, Globe,
} from "lucide-react";
import { Drawer, NavLink, ThemeToggle } from "./client";
import { Logo } from "./logo";
import { Avatar } from "./ui";
import { logout } from "@/app/actions/auth";
import { can } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/auth";

export const ICONS = {
  dashboard: LayoutDashboard, students: GraduationCap, admissions: Inbox, teachers: Users, staff: UserCog, classes: Library, subjects: BookOpen,
  sessions: CalendarRange, attendance: CalendarCheck, exams: ClipboardList, marks: PenLine, results: Award, timetable: CalendarDays,
  inventory: BookOpen, announcements: Megaphone, events: CalendarRange, gallery: Image, website: Globe, reports: BarChart3, pef: FolderLock,
  users: ShieldCheck, permissions: KeyRound, audit: ScrollText, settings: Settings, documents: FileText, home: Home, bell: Bell,
};
export type NavGroup = { heading?: string; items: { href: string; label: string; icon: keyof typeof ICONS; badge?: number }[] };

/** Each audience gets its own frame: office (dark sidebar), teacher (light sidebar), family (top tabs, bottom bar on phones). */
type Variant = "office" | "teacher" | "family";

const LINK = {
  office: ["text-white/65 hover:bg-white/10 hover:text-white", "!bg-gold !text-on-gold font-semibold"],
  teacher: ["text-muted hover:bg-surface2 hover:text-ink", "!bg-teal-soft !text-teal font-semibold"],
  family: ["text-muted hover:bg-surface2 hover:text-ink", "!bg-brand !text-on-brand font-semibold"],
  drawer: ["text-muted hover:bg-surface2 hover:text-ink", "!bg-brand-soft !text-brand font-semibold"],
} as const;

const Count = ({ n }: { n?: number }) => (n ? <span className="ml-auto rounded-full bg-bad px-1.5 text-[11px] font-bold text-surface">{n}</span> : null);

function Nav({ groups, look }: { groups: NavGroup[]; look: keyof typeof LINK }) {
  return (
    <nav aria-label="Main" className="space-y-5">
      {groups.filter((g) => g.items.length).map((g, i) => (
        <div key={g.heading ?? i}>
          {g.heading && <p className={`mb-1.5 px-3 text-[10.5px] font-bold uppercase tracking-[0.18em] ${look === "office" ? "text-gold/80" : "text-muted"}`}>{g.heading}</p>}
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const Icon = ICONS[it.icon];
              return (
                <li key={it.href}>
                  <Link href={it.href}>
                    <NavLink href={it.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${LINK[look][0]}`} active={LINK[look][1]}>
                      <Icon size={17} aria-hidden />{it.label}<Count n={it.badge} />
                    </NavLink>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Tabs({ groups, mobile }: { groups: NavGroup[]; mobile?: boolean }) {
  return (
    <nav aria-label="Main" className={mobile
      ? "no-print fixed inset-x-0 bottom-0 z-30 flex overflow-x-auto border-t border-line bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      : "no-print mx-auto hidden max-w-6xl gap-1 overflow-x-auto px-4 pb-3 md:flex"}>
      {groups.flatMap((g) => g.items).map((it) => {
        const Icon = ICONS[it.icon];
        return (
          <Link key={it.href} href={it.href} className={mobile ? "min-w-[4.6rem] flex-1" : ""}>
            <NavLink href={it.href}
              className={mobile ? "relative flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10.5px] font-semibold text-muted" : `flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${LINK.family[0]}`}
              active={mobile ? "!text-brand [&>svg]:scale-110" : LINK.family[1]}>
              <Icon size={mobile ? 20 : 16} aria-hidden />
              <span className={mobile ? "max-w-full truncate capitalize" : ""}>{mobile ? it.label.replace(/^My /, "").split(" ").slice(0, it.href.includes("/children/") ? 3 : 1).pop() : it.label}</span>
              {!!it.badge && <span className={mobile ? "absolute right-3 top-1 size-2 rounded-full bg-bad" : "rounded-full bg-bad px-1.5 text-[11px] font-bold text-surface"}>{mobile ? "" : it.badge}</span>}
            </NavLink>
          </Link>
        );
      })}
    </nav>
  );
}

function Account({ user }: { user: CurrentUser }) {
  return (
    <div className="ml-auto flex items-center gap-1">
      <ThemeToggle />
      <Link href="/change-password" aria-label="Change password" title="Change password" className="rounded-xl p-2 hover:bg-surface2"><KeyRound size={18} /></Link>
      <form action={logout}><button aria-label="Sign out" title="Sign out" className="cursor-pointer rounded-xl p-2 hover:bg-surface2"><LogOut size={18} /></button></form>
      <div className="ml-2 hidden items-center gap-3 border-l border-line pl-3 sm:flex">
        <Avatar name={user.name} className="size-9 text-xs" />
        <div className="leading-tight"><p className="text-sm font-semibold">{user.name}</p><p className="text-xs text-muted">{ROLE_LABEL[user.role]}</p></div>
      </div>
    </div>
  );
}

export function Shell({ user, groups, children, demo, variant = "office" }: { user: CurrentUser; groups: NavGroup[]; children: React.ReactNode; demo?: boolean; variant?: Variant }) {
  const family = variant === "family", office = variant === "office";
  const skip = <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 btn-primary">Skip to content</a>;
  const banner = demo && <p className="bg-warn-soft px-4 py-1.5 text-center text-xs font-semibold text-warn">DEMO DATA — these records are fictional. Do not enter real student information here.</p>;

  if (family) {
    return (
      <div className="min-h-dvh pb-24 md:pb-10">
        {skip}
        <header className="no-print sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3"><Link href="/"><Logo /></Link><Account user={user} /></div>
          <Tabs groups={groups} />
        </header>
        {banner}
        <main id="content" className="page-in mx-auto max-w-6xl p-4 sm:p-6 lg:py-8">{children}</main>
        <Tabs groups={groups} mobile />
      </div>
    );
  }
  return (
    <div className="min-h-dvh lg:pl-64">
      {skip}
      <aside className={`no-print fixed inset-y-0 left-0 hidden w-64 overflow-y-auto p-4 lg:block ${office ? "bg-night [scrollbar-color:#2a365c_transparent]" : "border-r border-line bg-surface"}`}>
        <Link href="/" className="mb-7 block px-2 pt-1"><Logo light={office} /></Link>
        <Nav groups={groups} look={office ? "office" : "teacher"} />
      </aside>
      <header className="no-print sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface/90 px-4 py-2.5 backdrop-blur sm:px-6">
        <Link href="/" className="lg:hidden"><Logo /></Link>
        {office && can(user, "students.view") && (
          <form action="/admin/students" role="search" className="relative hidden w-72 md:block">
            <Search size={15} aria-hidden className="absolute left-3.5 top-3 text-muted" />
            <input name="q" aria-label="Find a student" placeholder="Find a student…" className="input !rounded-full !bg-surface2 !py-2 !pl-9" />
          </form>
        )}
        <Account user={user} />
        <Drawer><Nav groups={groups} look="drawer" /></Drawer>
      </header>
      {banner}
      <main id="content" className="page-in mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}

export const isDemo = async () => !!(await (await import("@/lib/db")).db.contentBlock.findUnique({ where: { key: "demo" } }));
