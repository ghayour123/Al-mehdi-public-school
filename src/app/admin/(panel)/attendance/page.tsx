import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Card, DataTable, EmptyState, Field, Filters, PageHeader, Select } from "@/components/ui";
import { StaffSheet, StudentSheet } from "@/components/sheets";
import { sectionOptions } from "@/components/panels";
import { fmtDate, fmtDateTime, isYmd, str, title, today, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Attendance" };
export default async function Attendance({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("attendance.manage");
  const sp = await searchParams;
  const tab = str(sp.tab) || "students";
  const date = isYmd(sp.date) && str(sp.date) <= today() ? str(sp.date) : today();
  const section = str(sp.section);
  const tabs = [["students", "Students"], ["staff", "Staff"], ["changes", "Correction history"]];
  return (
    <>
      <PageHeader title="Attendance">
        <Link className="btn-secondary" href="/admin/reports?type=attendance">Monthly report</Link>
      </PageHeader>
      <nav className="mb-4 flex gap-2">{tabs.map(([k, l]) => <Link key={k} href={`?tab=${k}`} className={tab === k ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>{l}</Link>)}</nav>
      {tab === "students" && <>
        <div className="card mb-6"><Filters search={false}>
          <Select name="section" label="Class and section" all="— Select —" defaultValue={section} options={await sectionOptions()} />
          <Field label="Date" name="date" type="date" defaultValue={date} max={today()} />
        </Filters></div>
        {section && (await db.section.findUnique({ where: { id: section } })) ? <StudentSheet sectionId={section} date={date} /> : <div className="card"><EmptyState title="Choose a class to mark or review attendance" /></div>}
      </>}
      {tab === "staff" && <>
        <div className="card mb-6"><Filters search={false}><input type="hidden" name="tab" value="staff" /><Field label="Date" name="date" type="date" defaultValue={date} max={today()} /></Filters></div>
        <StaffSheet date={date} />
      </>}
      {tab === "changes" && (
        <Card title="Latest 100 corrections">
          <DataTable rows={await db.attendanceChange.findMany({ orderBy: { at: "desc" }, take: 100 })} empty="No corrections made" columns={[
            { label: "When", render: (r) => fmtDateTime(r.at) }, { label: "Who", render: (r) => r.subject }, { label: "For date", render: (r) => fmtDate(r.date) },
            { label: "Change", render: (r) => `${title(r.oldStatus)} → ${title(r.newStatus)}` }, { label: "Reason", render: (r) => r.reason }, { label: "By", render: (r) => r.byName },
          ]} />
        </Card>
      )}
    </>
  );
}
