import Link from "next/link";
import { ArrowRight, BookOpen, CalendarCheck, GraduationCap, Inbox, Library, Megaphone, PenLine, UserCog, UserPlus, Users } from "lucide-react";
import { db } from "@/lib/db";
import { can, requireUser } from "@/lib/auth";
import { Avatar, Bars, Card, Columns, DataTable, EmptyState, Ring, StatCard } from "@/components/ui";
import { fmtDate, fmtDateTime, pct, toDate, today, ymd } from "@/lib/utils";
import { sectionResults } from "@/lib/services/exams";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
  const see = {
    students: can(user, "students.view"), staff: can(user, "staff.view"), attendance: can(user, "attendance.manage"), exams: can(user, "exams.manage"),
    inventory: can(user, "inventory.manage"), ann: can(user, "announcements.manage"), admissions: can(user, "admissions.manage"),
  };
  const now = toDate(today()), since = new Date(now.getTime() - 13 * 86_400_000);
  const [students, teachers, otherStaff, classes, todays, trend, recent, exams, notices, items, inquiries, sections, latestExam] = await Promise.all([
    db.student.count({ where: { status: "ACTIVE" } }),
    db.staff.count({ where: { type: "TEACHER", active: true } }),
    db.staff.count({ where: { type: "NON_TEACHING", active: true } }),
    db.schoolClass.count(),
    db.studentAttendance.groupBy({ by: ["status"], where: { date: now }, _count: true }),
    db.studentAttendance.groupBy({ by: ["date", "status"], where: { date: { gte: since, lte: now } }, _count: true }),
    db.student.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    db.exam.findMany({ where: { endDate: { gte: now } }, orderBy: { startDate: "asc" }, take: 5 }),
    db.announcement.findMany({ orderBy: { publishAt: "desc" }, take: 5 }),
    db.inventoryItem.findMany({ select: { id: true, name: true, quantity: true, lowStock: true, unit: true } }),
    db.admissionInquiry.count({ where: { status: "NEW" } }),
    db.section.findMany({ where: { session: { isCurrent: true } }, include: { class: true, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } }, orderBy: { class: { sortOrder: "asc" } } }),
    db.exam.findFirst({ where: { papers: { some: { marks: { some: {} } } } }, orderBy: { endDate: "desc" }, include: { papers: { select: { sectionId: true }, distinct: ["sectionId"] } } }),
  ]);
  const count = (s: string) => todays.find((t) => t.status === s)?._count ?? 0;
  const marked = todays.reduce((n, t) => n + t._count, 0);
  const attended = count("PRESENT") + count("LATE");

  const days = new Map<string, { in: number; all: number }>();
  for (const r of trend) {
    const k = ymd(r.date), d = days.get(k) ?? { in: 0, all: 0 };
    d.all += r._count;
    if (r.status === "PRESENT" || r.status === "LATE") d.in += r._count;
    days.set(k, d);
  }
  const perClass = new Map<string, number>();
  for (const s of sections) perClass.set(s.class.name, (perClass.get(s.class.name) ?? 0) + s._count.enrollments);

  const performance: { label: string; value: number }[] = [];
  if (see.exams && latestExam) {
    for (const { sectionId } of latestExam.papers) {
      const res = await sectionResults(latestExam.id, sectionId);
      const done = res?.rows.filter((r) => r.complete) ?? [];
      const sec = sections.find((s) => s.id === sectionId);
      if (done.length && sec) performance.push({ label: `${sec.class.name} ${sec.name}`, value: Math.round(done.reduce((n, r) => n + r.percent, 0) / done.length) });
    }
  }
  const low = items.filter((i) => i.quantity <= i.lowStock);

  const quick = [
    can(user, "students.manage") && { href: "/admin/students/new", label: "Admit a student", icon: UserPlus },
    see.attendance && { href: "/admin/attendance", label: "Mark attendance", icon: CalendarCheck },
    see.exams && { href: "/admin/marks", label: "Enter marks", icon: PenLine },
    see.ann && { href: "/admin/announcements", label: "Post a notice", icon: Megaphone },
  ].filter((x) => !!x);
  const todayRows = [["Present", count("PRESENT"), "bg-good"], ["Late", count("LATE"), "bg-teal"], ["Leave", count("LEAVE"), "bg-warn"], ["Absent", count("ABSENT"), "bg-bad"]] as const;

  return (
    <>
      <div className="relative mb-6 overflow-hidden rounded-3xl bg-night p-6 text-white sm:p-8">
        <div aria-hidden className="pattern absolute inset-0 opacity-[0.06]" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-sm text-white/70">{fmtDate(now)} · {user.name}</p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl">Dashboard</h1>
          </div>
          {quick.length > 0 && <div className="flex flex-wrap gap-2">{quick.map((q, i) => <Link key={q.href} href={q.href} className={i === 0 ? "btn-gold" : "btn-ghost"}><q.icon size={15} aria-hidden />{q.label}</Link>)}</div>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {see.students && <StatCard label="Active students" value={students} icon={GraduationCap} href="/admin/students" />}
        {see.staff && <StatCard label="Teachers" value={teachers} icon={Users} href="/admin/teachers" tone="teal" />}
        {see.staff && <StatCard label="Other staff" value={otherStaff} icon={UserCog} href="/admin/staff" tone="gold" />}
        <StatCard label="Classes" value={classes} icon={Library} />
        {see.admissions && <StatCard label="New inquiries" value={inquiries} icon={Inbox} href="/admin/admissions" tone="gold" />}
        {see.inventory && <StatCard label="Stock items" value={items.length} hint={`${low.length} low on stock`} icon={BookOpen} href="/admin/inventory" tone={low.length ? "bad" : "teal"} />}
      </div>

      {see.attendance && (
        <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_2fr]">
          <Card title="Attendance today" action={<Link className="link flex items-center gap-1 text-sm" href="/admin/attendance">Open<ArrowRight size={14} /></Link>}>
            <div className="flex flex-wrap items-center justify-center gap-6">
              <Ring size={148} label="Attendance today" value={marked ? Math.round(pct(attended, marked)) : null} />
              {marked ? (
                <dl className="min-w-32 flex-1 space-y-2.5 text-sm">{todayRows.map(([l, n, c]) => <div key={l} className="flex items-center gap-2.5"><span aria-hidden className={`size-2.5 rounded-full ${c}`} /><dt className="text-muted">{l}</dt><dd className="ml-auto font-bold tabular-nums">{n}</dd></div>)}</dl>
              ) : <p className="min-w-32 flex-1 text-sm text-muted">Not marked yet today.</p>}
            </div>
          </Card>
          <Card title="Attendance, last 14 days (marked days)">
            <Columns suffix="%" data={[...days].sort().map(([d, v]) => ({ label: fmtDate(toDate(d)).slice(0, -5), value: Math.round(pct(v.in, v.all)), hint: `${v.in} of ${v.all} attended` }))} />
          </Card>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {see.students && <Card title="Students by class"><Bars data={[...perClass].map(([label, value]) => ({ label, value }))} /></Card>}
        {see.exams && <Card title={latestExam ? `Average score: ${latestExam.name}` : "Academic performance"}><Bars max={100} suffix="%" data={performance} /></Card>}
        {see.students && (
          <Card title="Recent admissions">
            <DataTable rows={recent} empty="No students yet" columns={[
              { label: "Student", render: (s) => <span className="flex items-center gap-2.5"><Avatar name={s.name} photoId={s.photoId} className="size-8 text-[11px]" /><Link className="link" href={`/admin/students/${s.id}`}>{s.name}</Link></span> },
              { label: "Admission no.", render: (s) => s.admissionNo },
              { label: "Date", render: (s) => fmtDate(s.admissionDate) },
            ]} />
          </Card>
        )}
        {see.exams && (
          <Card title="Upcoming examinations">
            <DataTable rows={exams} empty="None scheduled" columns={[{ label: "Exam", render: (e) => e.name }, { label: "Dates", render: (e) => `${fmtDate(e.startDate)} – ${fmtDate(e.endDate)}` }]} />
          </Card>
        )}
        {see.ann && (
          <Card title="Recent announcements">
            {notices.length ? <ul className="space-y-4">{notices.map((n) => <li key={n.id} className="flex gap-3"><span className="icon-tile !size-9"><Megaphone size={15} /></span><div><p className="text-sm font-semibold">{n.title}</p><p className="text-xs text-muted">{fmtDateTime(n.publishAt)}</p></div></li>)}</ul> : <EmptyState title="No announcements" />}
          </Card>
        )}
        {see.inventory && (
          <Card title="Low stock">
            <DataTable rows={low.slice(0, 8)} empty="All items are above their alert level" columns={[{ label: "Item", render: (i) => <Link className="link" href={`/admin/inventory/${i.id}`}>{i.name}</Link> }, { label: "Left", render: (i) => `${i.quantity} ${i.unit}` }]} />
          </Card>
        )}
      </div>
    </>
  );
}
