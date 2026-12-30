import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Card, EmptyState, Filters, PageHeader, Select } from "@/components/ui";
import { ActionForm, PrintButton } from "@/components/client";
import { TimetableView } from "@/components/views";
import { sectionOptions } from "@/components/panels";
import { setSlot } from "@/app/actions/school";
import { teacherOptions } from "@/lib/resources";
import { str, WEEKDAYS, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Timetable" };
export default async function Timetable({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("timetable.manage");
  const section = str((await searchParams).section);
  const periods = await db.period.findMany({ where: { isBreak: false }, orderBy: { sortOrder: "asc" } });
  const found = section ? await db.section.findUnique({ where: { id: section }, include: { class: true } }) : null;
  const subjects = await db.subject.findMany({ orderBy: { name: "asc" } });
  return (
    <>
      <PageHeader title="Timetable" text="A teacher cannot be placed in two classes at the same time.">
        <Link className="btn-secondary" href="/admin/periods">Configure periods</Link>
        {found && <PrintButton />}
      </PageHeader>
      <div className="card no-print mb-6"><Filters search={false}><Select name="section" label="Class and section" all="— Select —" defaultValue={section} options={await sectionOptions()} /></Filters></div>
      {!found ? <div className="card"><EmptyState title="Choose a class" /></div> : !periods.length ? <div className="card"><EmptyState title="Add periods first" /></div> : (
        <div className="space-y-6">
          <Card title={`${found.class.name} – ${found.name}`}><TimetableView sectionId={found.id} /></Card>
          <Card title="Set a period" className="no-print">
            <ActionForm action={setSlot.bind(null, found.id)} submit="Save period" className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Select name="weekday" label="Day" options={WEEKDAYS.map((d, i) => ({ value: String(i + 1), label: d }))} />
              <Select name="periodId" label="Period" options={periods.map((p) => ({ value: p.id, label: `${p.name} (${p.startTime})` }))} />
              <Select name="subjectId" label="Subject" all="— Free (clear) —" options={subjects.map((s) => ({ value: s.id, label: s.name }))} />
              <Select name="staffId" label="Teacher" all="— Select —" options={await teacherOptions()} />
            </ActionForm>
          </Card>
        </div>
      )}
    </>
  );
}
