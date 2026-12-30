import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { EmptyState, Filters, PageHeader, Select } from "@/components/ui";
import { MarksSheet } from "@/components/sheets";
import { str, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Marks entry" };
export default async function Marks({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("exams.manage");
  const paper = str((await searchParams).paper);
  const papers = await db.examPaper.findMany({
    where: { exam: { session: { isCurrent: true } } }, include: { exam: true, subject: true, section: { include: { class: true } } },
    orderBy: [{ exam: { startDate: "desc" } }, { section: { class: { sortOrder: "asc" } } }, { subject: { name: "asc" } }],
  });
  return (
    <>
      <PageHeader title="Marks entry" />
      <div className="card mb-6"><Filters search={false}>
        <Select name="paper" label="Paper" all="— Select —" defaultValue={paper} options={papers.map((p) => ({ value: p.id, label: `${p.exam.name} · ${p.section.class.name} ${p.section.name} · ${p.subject.name}` }))} />
      </Filters></div>
      {paper && (await db.examPaper.findUnique({ where: { id: paper } })) ? <MarksSheet paperId={paper} /> : <div className="card"><EmptyState title={papers.length ? "Choose a paper" : "No papers yet"} text={papers.length ? undefined : "Create an examination and add papers first."} /></div>}
    </>
  );
}
