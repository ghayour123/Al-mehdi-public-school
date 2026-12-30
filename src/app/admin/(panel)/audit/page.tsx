import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { DataTable, Filters, PageHeader, PAGE_SIZE, Pagination } from "@/components/ui";
import { fmtDateTime, pageOf, str, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Audit log" };
export default async function Audit({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("audit.view");
  const sp = await searchParams;
  const q = str(sp.q), page = pageOf(sp.page);
  const where = q ? { OR: ["userName", "action", "entity", "entityId"].map((k) => ({ [k]: { contains: q, mode: "insensitive" as const } })) } : {};
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { at: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.auditLog.count({ where }),
  ]);
  return (
    <>
      <PageHeader title="Audit log" text="Sign-ins and changes. Entries cannot be edited from the application." />
      <div className="card">
        <Filters q={q} searchLabel="User, action, record type or ID" />
        <DataTable rows={rows} columns={[
          { label: "When", render: (r) => fmtDateTime(r.at) }, { label: "User", render: (r) => r.userName }, { label: "Action", render: (r) => r.action },
          { label: "Record", render: (r) => <span className="text-xs">{r.entity} {r.entityId}</span> }, { label: "IP", render: (r) => r.ip },
          { label: "Details", render: (r) => r.details ? <details><summary className="link cursor-pointer text-xs">Show</summary><pre className="max-w-md overflow-auto whitespace-pre-wrap text-left text-xs">{JSON.stringify(r.details, null, 1)}</pre></details> : "" },
        ]} />
        <Pagination page={page} total={total} params={sp} />
      </div>
    </>
  );
}
