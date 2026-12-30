import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/auth";
import { RESOURCES } from "@/lib/resources";
import { pageOf, str, type SearchParams } from "@/lib/utils";
import { DataTable, Filters, PageHeader, PAGE_SIZE, Pagination } from "@/components/ui";
import { ActionForm, Modal } from "@/components/client";
import { ResourceFields } from "@/components/fields";
import { saveResource } from "@/app/actions/resources";

export default async function ResourceList({ params, searchParams }: { params: Promise<{ resource: string }>; searchParams: SearchParams }) {
  const { resource: key } = await params;
  if (!Object.hasOwn(RESOURCES, key)) notFound();
  const r = RESOURCES[key];
  const user = await requirePermission(r.view ?? r.permission);
  const manage = can(user, r.permission);
  const sp = await searchParams;
  const q = str(sp.q), page = pageOf(sp.page);
  const where = { ...r.where, ...(q && r.search ? { OR: r.search.map((k) => ({ [k]: { contains: q, mode: "insensitive" } })) } : {}) };
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const model = db[r.model] as any;
  const [rows, total] = await Promise.all([
    model.findMany({ where, include: r.include, orderBy: r.orderBy, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    model.count({ where }),
  ]);
  return (
    <>
      <PageHeader title={r.title} text={r.text}>
        {manage && (
          <Modal label={<><Plus size={16} />Add {r.singular}</>} title={`Add ${r.singular}`}>
            <ActionForm action={saveResource.bind(null, key, null)} reset>
              <ResourceFields fields={r.fields} />
            </ActionForm>
          </Modal>
        )}
      </PageHeader>
      <div className="card">
        {r.search && <Filters q={q} />}
        <DataTable
          rows={rows}
          empty={q ? "No matches" : `No ${r.title.toLowerCase()} yet`}
          emptyText={q ? "Try a different search." : manage ? `Use “Add ${r.singular}” to create the first one.` : undefined}
          columns={[...r.columns, ...(manage ? [{ label: "Actions", render: (row: { id: string }) => <Link className="link" href={`/admin/${key}/${row.id}`}>Open</Link> }] : [])]}
        />
        <Pagination page={page} total={total} params={sp} />
      </div>
    </>
  );
}
