import { requirePermission } from "@/lib/auth";
import { Card, Field, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/client";
import { runImport } from "@/app/actions/students";

export const metadata = { title: "Import students" };
export default async function Import() {
  await requirePermission("students.manage");
  return (
    <>
      <PageHeader title="Import students" text="Excel (.xlsx) or CSV. If any row has a problem, nothing is imported.">
        <a className="btn-secondary" href="/admin/students/import/template">Download template</a>
      </PageHeader>
      <Card>
        <ul className="mb-5 list-disc space-y-1 pl-5 text-sm text-muted">
          <li>Dates as YYYY-MM-DD. Gender as Male or Female.</li>
          <li>Class and Section must already exist in the current session.</li>
          <li>Leave Admission No empty to generate numbers.</li>
        </ul>
        <ActionForm action={runImport} submit="Import" reset className="grid max-w-md gap-4">
          <Field label="File" name="file" type="file" accept=".xlsx,.csv" required />
        </ActionForm>
      </Card>
    </>
  );
}
