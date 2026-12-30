/** Data-entry sheets used by both the office and teacher portals. */
import { db } from "@/lib/db";
import { Card, EmptyState, Field, Badge, DataTable, Avatar } from "./ui";
import { ActionForm, MarkAll } from "./client";
import { enterMarks, markStaff, markStudents } from "@/app/actions/school";
import { STATUSES } from "@/lib/services/attendance";
import { sectionResults } from "@/lib/services/exams";
import { fmtDate, title, toDate } from "@/lib/utils";

const CHECKED: Record<string, string> = { PRESENT: "peer-checked:bg-good", ABSENT: "peer-checked:bg-bad", LEAVE: "peer-checked:bg-warn", LATE: "peer-checked:bg-teal" };

function Radios({ id, value }: { id: string; value?: string }) {
  return (
    <span role="radiogroup" className="inline-flex gap-1 rounded-full bg-surface2 p-1">
      {STATUSES.map((s) => (
        <label key={s} title={title(s)} className="cursor-pointer">
          <input type="radio" name={`st:${id}`} value={s} defaultChecked={(value ?? "PRESENT") === s} className="peer sr-only" />
          <span className={`block min-w-9 rounded-full px-3 py-1.5 text-center text-xs font-bold text-muted transition peer-checked:text-surface peer-focus-visible:underline ${CHECKED[s] ?? "peer-checked:bg-brand"}`}>
            <span className="sm:hidden">{s === "LATE" ? "Lt" : s[0]}</span><span className="hidden sm:inline">{title(s)}</span>
          </span>
        </label>
      ))}
    </span>
  );
}

export async function StudentSheet({ sectionId, date }: { sectionId: string; date: string }) {
  const d = toDate(date);
  const rows = await db.enrollment.findMany({
    where: { sectionId, startDate: { lte: d }, OR: [{ endDate: null }, { endDate: { gte: d } }] },
    include: { student: true, attendance: { where: { date: d } } },
    orderBy: [{ rollNo: "asc" }, { student: { name: "asc" } }],
  });
  if (!rows.length) return <div className="card"><EmptyState title="No students enrolled on this date" /></div>;
  const saved = rows.some((r) => r.attendance.length);
  return (
    <Card title={`${fmtDate(d)} · ${rows.length} students`} action={<Badge tone={saved ? "good" : "warn"}>{saved ? "Already marked" : "Not marked"}</Badge>}>
      <ActionForm key={`${sectionId}${date}`} action={markStudents.bind(null, sectionId, date)} submit="Save attendance" className="grid gap-4">
        <MarkAll value="PRESENT" label="Mark all present" />
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span className="flex items-center gap-3 text-sm"><Avatar name={r.student.name} photoId={r.student.photoId} className="size-9 text-xs" /><span><span className="font-semibold">{r.student.name}</span><span className="block text-xs text-muted">{r.rollNo ? `Roll ${r.rollNo} · ` : ""}{r.student.admissionNo}</span></span></span>
              <Radios id={r.id} value={r.attendance[0]?.status} />
            </li>
          ))}
        </ul>
        {saved && <Field label="Reason for correction (required if you change a saved status)" name="reason" />}
      </ActionForm>
    </Card>
  );
}

export async function StaffSheet({ date }: { date: string }) {
  const d = toDate(date);
  const rows = await db.staff.findMany({ where: { OR: [{ active: true }, { attendance: { some: { date: d } } }] }, include: { attendance: { where: { date: d } } }, orderBy: [{ type: "asc" }, { name: "asc" }] });
  if (!rows.length) return <div className="card"><EmptyState title="Add staff first" /></div>;
  const saved = rows.some((r) => r.attendance.length);
  return (
    <Card title={`Staff · ${fmtDate(d)}`} action={<Badge tone={saved ? "good" : "warn"}>{saved ? "Already marked" : "Not marked"}</Badge>}>
      <ActionForm key={date} action={markStaff.bind(null, date)} submit="Save attendance" className="grid gap-4">
        <MarkAll value="PRESENT" label="Mark all present" />
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-sm"><span className="font-semibold">{r.name}</span> <span className="text-xs text-muted">{r.designation}</span></span>
              <Radios id={r.id} value={r.attendance[0]?.status} />
            </li>
          ))}
        </ul>
        {saved && <Field label="Reason for correction (required if you change a saved status)" name="reason" />}
      </ActionForm>
    </Card>
  );
}

export async function MarksSheet({ paperId }: { paperId: string }) {
  const paper = await db.examPaper.findUniqueOrThrow({ where: { id: paperId }, include: { exam: true, subject: true, section: { include: { class: true } }, marks: true } });
  const rows = await db.enrollment.findMany({
    where: { sectionId: paper.sectionId, OR: [{ status: "ACTIVE" }, { marks: { some: { paperId } } }] },
    include: { student: true }, orderBy: [{ rollNo: "asc" }, { student: { name: "asc" } }],
  });
  if (!rows.length) return <div className="card"><EmptyState title="No students in this section" /></div>;
  return (
    <Card title={`${paper.exam.name} · ${paper.section.class.name} ${paper.section.name} · ${paper.subject.name} (out of ${paper.maxMarks})`}>
      <ActionForm key={paperId} action={enterMarks.bind(null, paperId)} submit="Save marks" className="grid gap-4">
        <ul className="divide-y divide-line">
          {rows.map((r) => {
            const m = paper.marks.find((x) => x.enrollmentId === r.id);
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-sm"><span className="mr-2 text-muted">{r.rollNo}</span><span className="font-semibold">{r.student.name}</span></span>
                <span className="flex items-center gap-3">
                  <input name={`m:${r.id}`} aria-label={`Marks for ${r.student.name}`} defaultValue={m && !m.absent ? m.obtained : ""} inputMode="decimal" type="number" step="0.01" min={0} max={paper.maxMarks} className="input !w-24" />
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-muted"><input type="checkbox" name={`a:${r.id}`} defaultChecked={m?.absent} />Absent</label>
                </span>
              </li>
            );
          })}
        </ul>
      </ActionForm>
    </Card>
  );
}

export async function ResultSheet({ examId, sectionId }: { examId: string; sectionId: string }) {
  const res = await sectionResults(examId, sectionId);
  if (!res?.papers.length) return <div className="card"><EmptyState title="No papers for this section in this exam" /></div>;
  const done = res.rows.filter((r) => r.complete);
  const avg = done.length ? Math.round(done.reduce((n, r) => n + r.percent, 0) / done.length) : 0;
  return (
    <Card title={`${res.exam.name} results`} action={<span className="text-sm text-muted">{done.length}/{res.rows.length} complete · average {done.length ? `${avg}%` : "—"} · {done.filter((r) => r.passed).length} passed</span>}>
      <DataTable rows={res.rows.map((r) => ({ ...r, id: r.enrollment.id }))} empty="No students" columns={[
        { label: "Position", render: (r) => r.position ?? "—" },
        { label: "Student", render: (r) => r.enrollment.student.name },
        ...res.papers.map((p, i) => ({ label: p.subject.name, render: (r: (typeof res.rows)[number]) => (r.subjects[i].absent ? "Abs" : (r.subjects[i].obtained ?? "—")) })),
        { label: "Total", render: (r) => `${r.obtained}/${r.max}` },
        { label: "%", render: (r) => r.percent },
        { label: "Grade", render: (r) => r.grade },
        { label: "Result", render: (r) => <Badge>{!r.complete ? "Incomplete" : r.passed ? "Pass" : "Fail"}</Badge> },
        { label: "Card", render: (r) => <a className="link" href={`/report-card?exam=${examId}&enrollment=${r.id}`}>View</a> },
      ]} />
    </Card>
  );
}
