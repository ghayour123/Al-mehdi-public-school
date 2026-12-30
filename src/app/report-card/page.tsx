import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requireUser } from "@/lib/auth";
import { canViewStudent } from "@/lib/services/scope";
import { sectionResults } from "@/lib/services/exams";
import { tally } from "@/lib/services/attendance";
import { PrintButton } from "@/components/client";
import { Logo } from "@/components/logo";
import { fmtDate, str, type SearchParams } from "@/lib/utils";
import { HOME } from "@/lib/permissions";

export const metadata = { title: "Report card" };
export default async function ReportCard({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const enrollment = await db.enrollment.findUnique({ where: { id: str(sp.enrollment) }, include: { student: true, section: { include: { class: true } }, attendance: true } });
  if (!enrollment || !(await canViewStudent(user, enrollment.studentId))) notFound();
  const res = await sectionResults(str(sp.exam), enrollment.sectionId);
  const row = res?.rows.find((r) => r.enrollment.id === enrollment.id);
  const staffView = (user.role === "ADMIN" || user.role === "SUPER_ADMIN") && can(user, "exams.manage");
  if (!res || !row || (!res.exam.published && !staffView)) notFound();
  const att = tally(enrollment.attendance);
  const s = enrollment.student;
  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-8">
      <div className="no-print mb-4 flex justify-between"><Link href={HOME[user.role]} className="btn-secondary">Back to portal</Link><PrintButton /></div>
      <article className="card p-6 sm:p-10">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-brand pb-4">
          <Logo />
          <div className="text-right text-sm"><p className="font-display text-xl font-semibold">Result Card</p><p className="text-muted">{res.exam.name} · {res.exam.session.name}</p>{!res.exam.published && <p className="font-bold text-bad">DRAFT — NOT PUBLISHED</p>}</div>
        </header>
        <dl className="my-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          {[["Student", s.name], ["Father's name", s.fatherName], ["Admission no.", s.admissionNo], ["Class", `${enrollment.section.class.name} – ${enrollment.section.name}`], ["Roll no.", enrollment.rollNo ?? "—"], ["Attendance", att.total ? `${att.percent}%` : "—"]].map(([k, v]) => <div key={k}><dt className="label !mb-0">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
        </dl>
        <table className="table">
          <thead><tr><th>Subject</th><th>Total</th><th>Pass</th><th>Obtained</th></tr></thead>
          <tbody>{row.subjects.map((x) => <tr key={x.subject}><td>{x.subject}</td><td>{x.max}</td><td>{x.pass}</td><td className="font-semibold">{x.absent ? "Absent" : (x.obtained ?? "—")}</td></tr>)}</tbody>
          <tfoot><tr className="font-bold"><td className="px-4 py-3">Total</td><td className="px-4">{row.max}</td><td /><td className="px-4">{row.obtained}</td></tr></tfoot>
        </table>
        <div className="mt-5 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          {[["Percentage", `${row.percent}%`], ["Grade", row.grade], ["Position", row.position ?? "—"], ["Result", !row.complete ? "Incomplete" : row.passed ? "Pass" : "Fail"]].map(([k, v]) => <div key={String(k)} className="rounded-xl bg-surface2 p-3"><p className="label !mb-0">{k}</p><p className="font-display text-xl font-semibold">{v}</p></div>)}
        </div>
        {row.remark && <p className="mt-4 text-sm">Remarks: <strong>{row.remark}</strong></p>}
        <footer className="mt-16 grid grid-cols-3 gap-6 text-center text-xs text-muted">{["Class Teacher", "Head of School", "Parent / Guardian"].map((x) => <p key={x} className="border-t border-line pt-2">{x}</p>)}</footer>
        <p className="mt-4 text-center text-xs text-muted">Exam period {fmtDate(res.exam.startDate)} – {fmtDate(res.exam.endDate)}. Education at Al Mehdi Public School is free of cost.</p>
      </article>
    </main>
  );
}
