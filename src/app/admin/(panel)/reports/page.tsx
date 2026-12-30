import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { EmptyState, Field, Filters, PageHeader, PAGE_SIZE, Pagination, Select } from "@/components/ui";
import { sectionOptions } from "@/components/panels";
import { buildReport, REPORTS, type ReportType } from "@/lib/services/reports";
import { pageOf, str, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Reports" };
export default async function Reports({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("reports.view");
  const sp = await searchParams;
  const type = (Object.hasOwn(REPORTS, str(sp.type)) ? str(sp.type) : "enrollment") as ReportType;
  const p = { section: str(sp.section), month: str(sp.month), exam: str(sp.exam), templateId: str(sp.templateId) };
  const report = await buildReport(type, p);
  const page = pageOf(sp.page), size = PAGE_SIZE * 2;
  const query = new URLSearchParams(Object.entries({ type, ...p }).filter(([, v]) => v) as [string, string][]).toString();
  const needs = (...t: ReportType[]) => t.includes(type);
  return (
    <>
      <PageHeader title="Reports">
        <a className="btn-secondary" href={`/admin/reports/export?${query}&format=xlsx`}>Download Excel</a>
        <a className="btn-secondary" href={`/admin/reports/export?${query}&format=pdf`}>Download PDF</a>
      </PageHeader>
      <div className="card">
        <Filters search={false}>
          <Select name="type" label="Report" defaultValue={type} options={Object.entries(REPORTS).map(([value, label]) => ({ value, label }))} />
          {needs("enrollment", "attendance", "results") && <Select name="section" label="Class" all="All classes" defaultValue={p.section} options={await sectionOptions()} />}
          {needs("attendance") && <Field label="Month" name="month" type="month" defaultValue={p.month} />}
          {needs("results", "performance") && <Select name="exam" label="Examination" all="— Select —" defaultValue={p.exam} options={(await db.exam.findMany({ orderBy: { startDate: "desc" } })).map((e) => ({ value: e.id, label: e.name }))} />}
          {needs("template") && <Select name="templateId" label="Template" all="— Select —" defaultValue={p.templateId} options={(await db.reportTemplate.findMany()).map((t) => ({ value: t.id, label: t.name }))} />}
        </Filters>
        {report.rows.length ? (
          <div className="overflow-x-auto">
            <table className="table">
              <caption className="px-4 py-3 text-left font-semibold">{report.title}</caption>
              <thead><tr>{report.columns.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
              <tbody>{report.rows.slice((page - 1) * size, page * size).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
        ) : <EmptyState title="Nothing to report" text="Choose the required filters, or add records first." />}
        <Pagination page={page} total={report.rows.length} params={sp} size={size} />
      </div>
    </>
  );
}
