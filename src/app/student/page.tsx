import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, BookOpen, CalendarCheck } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { tally } from "@/lib/services/attendance";
import { Avatar, Card, Info, Ring } from "@/components/ui";
import { Notices } from "@/components/portal";
import { latestResult, TodayLessons, Welcome } from "@/components/dashboard";
import { fmtDate, title } from "@/lib/utils";

export const metadata = { title: "My profile" };
export default async function Student() {
  const user = await requireUser(["STUDENT"]);
  if (!user.studentId) notFound();
  const s = await db.student.findUniqueOrThrow({
    where: { id: user.studentId },
    include: { enrollments: { where: { status: "ACTIVE" }, include: { session: true, attendance: { select: { status: true } }, section: { include: { class: true, classTeacher: true, assignments: { include: { subject: true, staff: true } } } } } } },
  });
  const e = s.enrollments[0];
  const t = e ? tally(e.attendance) : null;
  const result = e ? await latestResult(e) : null;
  return (
    <>
      <Welcome eyebrow={e ? `${e.section.class.name} – ${e.section.name} · Session ${e.session.name}` : "Student"} name={s.name} text="Your classes, attendance and results in one place.">
        <Link href="/student/results" className="btn-gold"><Award size={15} />My results</Link>
        <Link href="/student/books" className="btn-ghost"><BookOpen size={15} />My books</Link>
      </Welcome>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="My attendance">
          <div className="flex items-center gap-5">
            <Ring label="My attendance in this class" value={t?.total ? t.percent : null} />
            <p className="text-sm text-muted">{t?.total ? `${t.PRESENT} present, ${t.ABSENT} absent, ${t.LEAVE} leave, ${t.LATE} late` : "Nothing recorded yet."}</p>
          </div>
          <Link href="/student/attendance" className="btn-secondary btn-sm mt-5"><CalendarCheck size={14} />Day by day</Link>
        </Card>
        <Card title="Latest result">
          {result ? (
            <>
              <p className="text-sm text-muted">{result.exam.name}</p>
              <p className="mt-2 flex items-baseline gap-3"><span className="font-display text-6xl">{result.row.grade}</span><span className="text-lg font-bold tabular-nums">{result.row.percent}%</span></p>
              <p className="mt-1 text-sm text-muted">{result.row.obtained} of {result.row.max} marks</p>
              <Link href="/student/results" className="btn-secondary btn-sm mt-4">All results</Link>
            </>
          ) : <p className="text-sm text-muted">Results appear here after the school publishes them.</p>}
        </Card>
        <Card title="Today" action={<Link className="link text-sm" href="/student/timetable">Week</Link>}>
          {e ? <TodayLessons sectionId={e.sectionId} /> : <p className="text-sm text-muted">You are not enrolled in a class.</p>}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Notices user={user} limit={3} heading={false} />
        <Card title="My teachers">
          {e?.section.classTeacher && <p className="mb-3 flex items-center gap-3"><Avatar name={e.section.classTeacher.name} className="size-10 text-xs" /><span className="text-sm"><span className="block font-semibold">{e.section.classTeacher.name}</span><span className="text-muted">Class teacher</span></span></p>}
          <ul>{e?.section.assignments.map((a) => <li key={a.id} className="flex justify-between gap-3 border-t border-line py-2.5 text-sm"><span className="font-semibold">{a.subject.name}</span><span className="text-muted">{a.staff.name}</span></li>)}</ul>
          {!e && <p className="text-sm text-muted">You are not enrolled in a class at the moment.</p>}
        </Card>
      </div>

      <Card title="My details" className="mt-6">
        <Info items={[["Admission no.", s.admissionNo], ["Roll number", e?.rollNo], ["Father's name", s.fatherName], ["Date of birth", fmtDate(s.dob)], ["Gender", title(s.gender)], ["Admitted", fmtDate(s.admissionDate)], ["Address", s.address]]} />
      </Card>
    </>
  );
}
