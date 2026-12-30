import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { teacherSections } from "@/lib/services/scope";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "My classes" };
export default async function Classes() {
  const user = await requireUser(["TEACHER"]);
  const sections = await teacherSections(user.staffId ?? "-");
  return (
    <>
      <PageHeader title="My classes" />
      {!sections.length && <div className="card"><EmptyState title="No classes assigned yet" text="Ask the school office to assign your classes." /></div>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((s) => (
          <Card key={s.id} title={`${s.class.name} – ${s.name}`} action={s.classTeacherId === user.staffId ? <Badge tone="brand">Class teacher</Badge> : undefined}>
            <p className="text-sm text-muted">{s._count.enrollments} students</p>
            <p className="mt-1 text-sm">{s.assignments.filter((a) => a.staffId === user.staffId).map((a) => a.subject.name).join(", ") || "—"}</p>
            <Link href={`/teacher/classes/${s.id}`} className="btn-secondary btn-sm mt-4">Student list</Link>
          </Card>
        ))}
      </div>
    </>
  );
}
