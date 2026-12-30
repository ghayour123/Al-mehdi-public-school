import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Card, EmptyState, Filters, PageHeader, Select } from "@/components/ui";
import { ActionForm, Modal } from "@/components/client";
import { sectionOptions } from "@/components/panels";
import { copySections, promote } from "@/app/actions/school";
import { str, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Promotion" };
export default async function Promotion({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("students.manage");
  const source = str((await searchParams).source);
  const sessions = (await db.academicSession.findMany({ orderBy: { startDate: "desc" } })).map((s) => ({ value: s.id, label: s.name }));
  const all = await db.section.findMany({ include: { class: true, session: true }, orderBy: [{ session: { startDate: "desc" } }, { class: { sortOrder: "asc" } }] });
  const label = (s: (typeof all)[number]) => ({ value: s.id, label: `${s.session.name}: ${s.class.name} – ${s.name}` });
  const from = all.find((s) => s.id === source);
  const students = from ? await db.enrollment.findMany({ where: { sectionId: from.id, status: "ACTIVE" }, include: { student: true }, orderBy: { student: { name: "asc" } } }) : [];
  return (
    <>
      <PageHeader title="Promotion" text="1. Create the new session and copy its sections. 2. Promote each section. History is kept.">
        <Modal label="Copy sections to new session" title="Copy sections" className="btn-secondary">
          <ActionForm action={copySections} submit="Copy" className="grid gap-3">
            <Select name="from" label="From session" required all="— Select —" options={sessions} />
            <Select name="to" label="To session" required all="— Select —" options={sessions} />
          </ActionForm>
        </Modal>
      </PageHeader>
      <div className="card mb-6"><Filters search={false}><Select name="source" label="Current section" all="— Select —" defaultValue={source} options={all.map(label)} /></Filters>
        {!from && <EmptyState title="Choose a section to promote" />}
        {from && !students.length && <EmptyState title="No active students in this section" />}
      </div>
      {from && students.length > 0 && (
        <Card title={`${from.class.name} – ${from.name}: ${students.length} students`}>
          <ActionForm action={promote.bind(null, from.id)} submit="Apply to selected" confirm="Apply promotion to the selected students?" className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Select name="outcome" label="Outcome" options={[{ value: "PROMOTED", label: "Promote" }, { value: "RETAINED", label: "Retain (repeat class)" }, { value: "COMPLETED", label: "Passed out of school" }]} />
              <Select name="targetId" label="Target section" all="— Not needed for passed out —" options={all.filter((s) => s.sessionId !== from.sessionId).map(label)} />
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {students.map((e) => <li key={e.id}><label className="flex items-center gap-2 rounded-xl border border-line p-3 text-sm"><input type="checkbox" name="student" value={e.studentId} defaultChecked />{e.student.name} <span className="text-muted">{e.student.admissionNo}</span></label></li>)}
            </ul>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
