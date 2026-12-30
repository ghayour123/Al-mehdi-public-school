import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { EmptyState, Filters, PageHeader, Select } from "@/components/ui";
import { MarksSheet } from "@/components/sheets";
import { str, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Marks entry" };
export default async function Marks({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser(["TEACHER"]);
  const paper = str((await searchParams).paper);
  const assignments = await db.teachingAssignment.findMany({ where: { staffId: user.staffId ?? "-" } });
  const papers = await db.examPaper.findMany({
    where: { exam: { published: false }, OR: assignments.map((a) => ({ sectionId: a.sectionId, subjectId: a.subjectId })) },
    include: { exam: true, subject: true, section: { include: { class: true } } }, orderBy: { exam: { startDate: "desc" } },
  });
  const allowed = assignments.length ? papers.find((p) => p.id === paper) : undefined;
  return (
    <>
      <PageHeader title="Marks entry" text="Only your own subjects, until results are published." />
      <div className="card mb-6"><Filters search={false}>
        <Select name="paper" label="Paper" all="— Select —" defaultValue={paper} options={(assignments.length ? papers : []).map((p) => ({ value: p.id, label: `${p.exam.name} · ${p.section.class.name} ${p.section.name} · ${p.subject.name}` }))} />
      </Filters></div>
      {allowed ? <MarksSheet paperId={allowed.id} /> : <div className="card"><EmptyState title={papers.length && assignments.length ? "Choose a paper" : "No papers are waiting for marks"} /></div>}
    </>
  );
}
