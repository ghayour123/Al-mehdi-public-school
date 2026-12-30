import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { canAccessSection } from "@/lib/services/scope";
import { tally } from "@/lib/services/attendance";
import { sectionResults } from "@/lib/services/exams";
import { Card, DataTable, PageHeader } from "@/components/ui";

export default async function ClassList({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["TEACHER"]);
  const { id } = await params;
  if (!(await canAccessSection(user, id))) notFound();
  const section = await db.section.findUniqueOrThrow({ where: { id }, include: { class: true, assignments: { where: { staffId: user.staffId ?? "-" }, include: { subject: true } } } });
  // Teachers get only what they need: no B-Form, CNIC or address.
  const rows = await db.enrollment.findMany({
    where: { sectionId: id, status: "ACTIVE" }, orderBy: [{ rollNo: "asc" }, { student: { name: "asc" } }],
    include: { attendance: { select: { status: true } }, student: { select: { name: true, fatherName: true, admissionNo: true, guardians: { orderBy: { isPrimary: "desc" }, take: 1, select: { guardian: { select: { phone: true } } } } } } },
  });
  const exam = await db.exam.findFirst({ where: { papers: { some: { sectionId: id, marks: { some: {} } } } }, orderBy: { startDate: "desc" } });
  const results = exam ? await sectionResults(exam.id, id) : null;
  const mySubjects = section.assignments.map((a) => a.subject.name);
  return (
    <>
      <PageHeader title={`${section.class.name} – ${section.name}`} text={`${rows.length} students`} />
      <Card>
        <DataTable rows={rows} empty="No students" columns={[
          { label: "Roll", render: (r) => r.rollNo ?? "—" },
          { label: "Student", render: (r) => r.student.name },
          { label: "Father", render: (r) => r.student.fatherName },
          { label: "Guardian phone", render: (r) => { const p = r.student.guardians[0]?.guardian.phone; return p ? <a className="link" href={`tel:${p}`}>{p}</a> : "—"; } },
          { label: "Attendance", render: (r) => (r.attendance.length ? `${tally(r.attendance).percent}%` : "—") },
          ...mySubjects.map((name) => ({ label: `${name} (${exam?.name ?? "latest"})`, render: (r: (typeof rows)[number]) => { const m = results?.rows.find((x) => x.enrollment.id === r.id)?.subjects.find((s) => s.subject === name); return !m ? "—" : m.absent ? "Absent" : m.obtained === null ? "—" : `${m.obtained}/${m.max}`; } })),
        ]} />
      </Card>
    </>
  );
}
