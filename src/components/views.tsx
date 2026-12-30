/** Read-only student views shared by the admin profile and the portals. Callers must authorize the studentId first. */
import Link from "next/link";
import { db } from "@/lib/db";
import { Badge, Card, DataTable, EmptyState, Ring } from "./ui";
import { fmtDate, fmtDateTime, title, ymd, WEEKDAYS } from "@/lib/utils";
import { monthRange, tally } from "@/lib/services/attendance";
import { sectionResults } from "@/lib/services/exams";

export async function AttendanceView({ studentId, month, extra = {} }: { studentId: string; month?: string; extra?: Record<string, string> }) {
  const range = monthRange(month ?? "");
  const [records, all] = await Promise.all([
    db.studentAttendance.findMany({ where: { enrollment: { studentId }, date: { gte: range.start, lt: range.end } }, orderBy: { date: "desc" } }),
    db.studentAttendance.findMany({ where: { enrollment: { studentId, session: { isCurrent: true } } }, select: { status: true } }),
  ]);
  const m = tally(records), y = tally(all);
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="This session"><div className="flex items-center gap-5"><Ring label="Attendance this session" value={y.total ? y.percent : null} /><p className="text-sm text-muted">{y.PRESENT} present · {y.LATE} late · {y.ABSENT} absent · {y.LEAVE} leave</p></div></Card>
        <Card title="Selected month"><div className="flex items-center gap-5"><Ring label="Attendance in the selected month" value={m.total ? m.percent : null} /><p className="text-sm text-muted">{m.total} day(s) recorded</p></div></Card>
      </div>
      <Card title="Daily record" action={
        <form className="no-print flex gap-2">
          {Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <input type="month" name="month" defaultValue={range.month} className="input !w-auto" aria-label="Month" /><button className="btn-secondary">Show</button>
        </form>
      }>
        <DataTable rows={records} empty="No attendance recorded this month" columns={[{ label: "Date", render: (r) => fmtDate(r.date) }, { label: "Status", render: (r) => <Badge>{r.status}</Badge> }]} />
      </Card>
    </div>
  );
}

export async function ResultsView({ studentId, includeDrafts = false }: { studentId: string; includeDrafts?: boolean }) {
  const enrollments = await db.enrollment.findMany({ where: { studentId }, include: { section: { include: { class: true } } } });
  const exams = await db.exam.findMany({
    where: { ...(includeDrafts ? {} : { published: true }), papers: { some: { sectionId: { in: enrollments.map((e) => e.sectionId) } } } },
    orderBy: { startDate: "desc" },
  });
  const cards = [];
  for (const exam of exams) {
    for (const e of enrollments) {
      const res = await sectionResults(exam.id, e.sectionId);
      const row = res?.rows.find((r) => r.enrollment.id === e.id);
      if (row && row.subjects.some((s) => s.obtained !== null)) cards.push({ exam, e, row });
    }
  }
  if (!cards.length) return <div className="card"><EmptyState title="No results published yet" /></div>;
  return (
    <div className="space-y-6">
      {cards.map(({ exam, e, row }) => (
        <Card key={`${exam.id}-${e.id}`} title={`${exam.name} · ${e.section.class.name} ${e.section.name}`} action={<Link className="btn-secondary btn-sm" href={`/report-card?exam=${exam.id}&enrollment=${e.id}`}>Report card</Link>}>
          <DataTable rows={row.subjects.map((s) => ({ ...s, id: s.subject }))} columns={[
            { label: "Subject", render: (s) => s.subject },
            { label: "Obtained", render: (s) => (s.absent ? "Absent" : (s.obtained ?? "—")) },
            { label: "Total", render: (s) => s.max },
          ]} />
          <p className="mt-3 flex flex-wrap items-center gap-3 text-sm font-semibold">
            {row.obtained}/{row.max} · {row.percent}% · Grade {row.grade}
            <Badge>{!row.complete ? "Incomplete" : row.passed ? "Pass" : "Fail"}</Badge>
            {!exam.published && <Badge>Draft</Badge>}
          </p>
        </Card>
      ))}
    </div>
  );
}

export async function TimetableView({ sectionId, staffId }: { sectionId?: string; staffId?: string }) {
  const [periods, entries] = await Promise.all([
    db.period.findMany({ orderBy: { sortOrder: "asc" } }),
    db.timetableEntry.findMany({
      where: sectionId ? { sectionId } : { staffId: staffId ?? "-", session: { isCurrent: true } },
      include: { subject: true, staff: true, section: { include: { class: true } } },
    }),
  ]);
  if (!entries.length) return <EmptyState title="No timetable published yet" />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[46rem] border-collapse text-sm">
        <thead><tr><th className="border border-line bg-night p-2.5 text-left text-white">Period</th>{WEEKDAYS.map((d) => <th key={d} className="border border-line bg-night p-2.5 text-white">{d}</th>)}</tr></thead>
        <tbody>
          {periods.map((p) => (
            <tr key={p.id}>
              <th className="border border-line p-2 text-left font-semibold">{p.name}<span className="block text-xs font-normal text-muted">{p.startTime}–{p.endTime}</span></th>
              {p.isBreak ? <td colSpan={6} className="border border-line bg-accent-soft p-2 text-center text-xs font-semibold uppercase tracking-widest">{p.name}</td> :
                WEEKDAYS.map((d, i) => {
                  const e = entries.find((x) => x.periodId === p.id && x.weekday === i + 1);
                  return <td key={d} className={`border border-line p-2 text-center ${e ? "bg-brand-soft/50" : ""}`}>{e ? <><span className="font-semibold">{e.subject.name}</span><span className="block text-xs text-muted">{sectionId ? e.staff.name : `${e.section.class.name} ${e.section.name}`}</span></> : ""}</td>;
                })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export async function BooksView({ studentId }: { studentId: string }) {
  const rows = await db.stockMovement.findMany({ where: { studentId }, include: { item: true }, orderBy: { at: "desc" } });
  return (
    <Card title="Books and materials received (free of cost)">
      <DataTable rows={rows} empty="Nothing recorded yet" columns={[
        { label: "Date", render: (r) => fmtDateTime(r.at) }, { label: "Item", render: (r) => r.item.name },
        { label: "Action", render: (r) => (r.type === "RETURN" ? "Returned" : title("RECEIVED")) }, { label: "Quantity", render: (r) => Math.abs(r.change) },
      ]} />
    </Card>
  );
}
