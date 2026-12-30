import Link from "next/link";
import { CalendarCheck, CheckCircle2, CircleDashed, GraduationCap, Library, PenLine } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { teacherSections } from "@/lib/services/scope";
import { Card, DataTable, EmptyState, StatCard } from "@/components/ui";
import { Notices } from "@/components/portal";
import { TodayLessons, Welcome } from "@/components/dashboard";
import { fmtDate, today, toDate } from "@/lib/utils";

export const metadata = { title: "Teacher dashboard" };
export default async function Teacher() {
  const user = await requireUser(["TEACHER"]);
  const staffId = user.staffId ?? "-";
  const sections = await teacherSections(staffId);
  const [exams, marked] = await Promise.all([
    db.exam.findMany({ where: { endDate: { gte: toDate(today()) }, papers: { some: { sectionId: { in: sections.map((s) => s.id) } } } }, orderBy: { startDate: "asc" } }),
    db.enrollment.findMany({ where: { sectionId: { in: sections.map((s) => s.id) }, attendance: { some: { date: toDate(today()) } } }, distinct: ["sectionId"], select: { sectionId: true } }),
  ]);
  const students = sections.reduce((n, s) => n + s._count.enrollments, 0);
  const done = new Set(marked.map((m) => m.sectionId));
  return (
    <>
      <Welcome eyebrow={fmtDate(toDate(today()))} name={user.name} text="Here is your teaching day.">
        <Link href="/teacher/attendance" className="btn-gold"><CalendarCheck size={15} />Take attendance</Link>
        <Link href="/teacher/marks" className="btn-ghost"><PenLine size={15} />Enter marks</Link>
      </Welcome>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="My classes" value={sections.length} icon={Library} href="/teacher/classes" tone="teal" />
        <StatCard label="Students" value={students} icon={GraduationCap} />
        <StatCard label="Attendance marked today" value={`${done.size}/${sections.length}`} icon={CalendarCheck} href="/teacher/attendance" tone="gold" />
        <StatCard label="Current exams" value={exams.length} icon={PenLine} href="/teacher/marks" />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_1fr]">
        <Card title="Today's lessons" action={<Link className="link text-sm" href="/teacher/timetable">Full week</Link>}><TodayLessons staffId={staffId} /></Card>
        <Card title="My classes">
          {sections.length ? (
            <ul className="space-y-3">
              {sections.map((s) => {
                const ok = done.has(s.id);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line p-4">
                    {ok ? <CheckCircle2 className="text-good" aria-hidden /> : <CircleDashed className="text-warn" aria-hidden />}
                    <div className="min-w-0 flex-1">
                      <Link href={`/teacher/classes/${s.id}`} className="font-display text-lg hover:text-teal">{s.class.name} – {s.name}</Link>
                      <p className="text-xs text-muted">{s._count.enrollments} students · {s.assignments.filter((a) => a.staffId === staffId).map((a) => a.subject.name).join(", ") || "Class teacher"}</p>
                    </div>
                    <Link href={`/teacher/attendance?section=${s.id}`} className={ok ? "btn-secondary btn-sm" : "btn-primary btn-sm"}>{ok ? "Review" : "Mark attendance"}</Link>
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState title="No classes assigned yet" text="Ask the school office to assign your classes." />}
        </Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Examinations">
          <DataTable rows={exams} empty="No upcoming examinations" columns={[{ label: "Exam", render: (e) => e.name }, { label: "Dates", render: (e) => `${fmtDate(e.startDate)} – ${fmtDate(e.endDate)}` }, { label: "", render: () => <Link className="link" href="/teacher/marks">Enter marks</Link> }]} />
        </Card>
        <Notices user={user} limit={3} heading={false} />
      </div>
    </>
  );
}
