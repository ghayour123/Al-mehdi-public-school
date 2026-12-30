import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canViewStudent } from "@/lib/services/scope";
import { AttendanceView, BooksView, ResultsView, TimetableView } from "@/components/views";
import { Card, EmptyState, Info, ProfileHeader } from "@/components/ui";
import { fmtDate, str, title, type SearchParams } from "@/lib/utils";

export default async function Child({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const user = await requireUser(["PARENT"]);
  const { id } = await params;
  if (!(await canViewStudent(user, id))) notFound();
  const sp = await searchParams;
  const tab = str(sp.tab) || "overview";
  const s = await db.student.findUniqueOrThrow({ where: { id }, include: { enrollments: { where: { status: "ACTIVE" }, include: { section: { include: { class: true, classTeacher: true } } } } } });
  const e = s.enrollments[0];
  return (
    <>
      <ProfileHeader name={s.name} photoId={s.photoId} text={e ? `${e.section.class.name} – ${e.section.name}` : "Not enrolled"} />
      <nav className="no-print mb-6 flex gap-2 overflow-x-auto">{["overview", "attendance", "results", "timetable", "books"].map((t) => <Link key={t} href={`?tab=${t}`} className={t === tab ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>{title(t)}</Link>)}</nav>
      {tab === "overview" && <Card title="Academic information"><Info items={[["Admission no.", s.admissionNo], ["Date of birth", fmtDate(s.dob)], ["Admitted", fmtDate(s.admissionDate)], ["Roll number", e?.rollNo], ["Class teacher", e?.section.classTeacher?.name]]} /></Card>}
      {tab === "attendance" && <AttendanceView studentId={id} month={str(sp.month)} extra={{ tab: "attendance" }} />}
      {tab === "results" && <ResultsView studentId={id} />}
      {tab === "timetable" && <Card>{e ? <TimetableView sectionId={e.sectionId} /> : <EmptyState title="Not enrolled" />}</Card>}
      {tab === "books" && <BooksView studentId={id} />}
    </>
  );
}
