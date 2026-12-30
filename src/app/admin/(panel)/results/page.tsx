import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { EmptyState, Filters, PageHeader, Select } from "@/components/ui";
import { ResultSheet } from "@/components/sheets";
import { sectionOptions } from "@/components/panels";
import { PrintButton } from "@/components/client";
import { str, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Results" };
export default async function Results({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("exams.manage");
  const sp = await searchParams;
  const exam = str(sp.exam), section = str(sp.section);
  const exams = await db.exam.findMany({ include: { session: true }, orderBy: { startDate: "desc" } });
  return (
    <>
      <PageHeader title="Class results">
        {exam && section && <><a className="btn-secondary" href={`/admin/reports/export?type=results&exam=${exam}&section=${section}&format=xlsx`}>Excel</a><a className="btn-secondary" href={`/admin/reports/export?type=results&exam=${exam}&section=${section}&format=pdf`}>PDF</a><PrintButton /></>}
      </PageHeader>
      <div className="card no-print mb-6"><Filters search={false}>
        <Select name="exam" label="Examination" all="— Select —" defaultValue={exam} options={exams.map((e) => ({ value: e.id, label: `${e.name} (${e.session.name})` }))} />
        <Select name="section" label="Class" all="— Select —" defaultValue={section} options={await sectionOptions({})} />
      </Filters></div>
      {exam && section ? <ResultSheet examId={exam} sectionId={section} /> : <div className="card"><EmptyState title="Choose an examination and class" /></div>}
    </>
  );
}
