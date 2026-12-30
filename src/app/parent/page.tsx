import Link from "next/link";
import { ArrowRight, Award, CalendarCheck, CalendarDays } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tally } from "@/lib/services/attendance";
import { Avatar, Badge, EmptyState, Ring } from "@/components/ui";
import { Notices, SchoolContact } from "@/components/portal";
import { latestResult, Welcome } from "@/components/dashboard";

export const metadata = { title: "Parent dashboard" };
export default async function Parent() {
  const user = await requireUser(["PARENT"]);
  const links = await db.studentGuardian.findMany({
    where: { guardianId: user.guardianId ?? "-" },
    include: { student: { include: { enrollments: { where: { status: "ACTIVE" }, include: { section: { include: { class: true, classTeacher: true } }, attendance: { select: { status: true } } } } } } },
  });
  const children = await Promise.all(links.map(async ({ student }) => ({ s: student, e: student.enrollments[0], result: student.enrollments[0] ? await latestResult(student.enrollments[0]) : null })));
  return (
    <>
      <Welcome eyebrow="Parent portal" name={user.name} text="See how your children are doing at school." />
      {!children.length && <div className="card"><EmptyState title="No children linked" text="Please contact the school office." /></div>}
      <div className="grid gap-6 lg:grid-cols-2">
        {children.map(({ s, e, result }) => {
          const t = e ? tally(e.attendance) : null;
          return (
            <article key={s.id} className="card overflow-hidden">
              <header className="flex items-center gap-4 border-b border-line bg-surface2/60 p-5">
                <Avatar name={s.name} photoId={s.photoId} className="size-14 text-base" />
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-2xl leading-tight">{s.name}</h2>
                  <p className="text-sm text-muted">{e ? `${e.section.class.name} – ${e.section.name}` : "Not enrolled"} · {s.admissionNo}</p>
                </div>
                <Badge>{s.status}</Badge>
              </header>
              <div className="grid grid-cols-2 divide-x divide-line">
                <div className="flex flex-col items-center gap-2 p-5 text-center">
                  <Ring label={`Attendance of ${s.name}`} value={t?.total ? t.percent : null} size={96} />
                  <p className="text-xs font-semibold text-muted">Attendance in current class</p>
                </div>
                <div className="flex flex-col items-center justify-center gap-1 p-5 text-center">
                  {result ? <><p className="font-display text-5xl">{result.row.grade}</p><p className="text-sm font-bold tabular-nums">{result.row.percent}%</p><p className="text-xs font-semibold text-muted">{result.exam.name}</p></>
                    : <p className="text-sm text-muted">No published result yet</p>}
                </div>
              </div>
              <footer className="flex flex-wrap items-center gap-2 border-t border-line p-4">
                <Link href={`/parent/children/${s.id}`} className="btn-primary btn-sm">View details<ArrowRight size={13} /></Link>
                {([["attendance", "Attendance", CalendarCheck], ["results", "Results", Award], ["timetable", "Timetable", CalendarDays]] as const).map(([tab, label, Icon]) => (
                  <Link key={tab} href={`/parent/children/${s.id}?tab=${tab}`} className="btn-secondary btn-sm"><Icon size={13} aria-hidden />{label}</Link>
                ))}
              </footer>
            </article>
          );
        })}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]"><Notices user={user} limit={4} heading={false} /><SchoolContact /></div>
    </>
  );
}
