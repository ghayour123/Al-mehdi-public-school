import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { RESOURCES } from "@/lib/resources";
import { Card, PageHeader, ProfileHeader } from "@/components/ui";
import { ActionForm, Confirm } from "@/components/client";
import { ResourceFields } from "@/components/fields";
import { deleteResource, saveResource } from "@/app/actions/resources";
import { ExamPanel, InventoryPanel, StaffPanel } from "@/components/panels";

export default async function ResourceDetail({ params }: { params: Promise<{ resource: string; id: string }> }) {
  const { resource: key, id } = await params;
  if (!Object.hasOwn(RESOURCES, key)) notFound();
  const r = RESOURCES[key];
  await requirePermission(r.permission);
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const row = await (db[r.model] as any).findFirst({ where: { id, ...r.where }, include: r.include });
  if (!row) notFound();
  const actions = (
    <>
      <Link href={`/admin/${key}`} className="btn-secondary">Back to {r.title.toLowerCase()}</Link>
      {!r.noDelete && <Confirm action={deleteResource.bind(null, key, id)} label="Delete" title={`Delete this ${r.singular}?`} text="This cannot be undone. Records that are in use cannot be deleted." className="btn-danger" />}
    </>
  );
  return (
    <>
      {key === "teachers" || key === "staff"
        ? <ProfileHeader name={row.name} photoId={row.photoId} text={row.designation}>{actions}</ProfileHeader>
        : <PageHeader title={row.name ?? row.title ?? row.label ?? r.singular}>{actions}</PageHeader>}
      <div className="space-y-6">
        <Card title="Details">
          <ActionForm action={saveResource.bind(null, key, id)} submit="Save changes">
            <ResourceFields fields={r.fields} values={r.values ? r.values(row) : row} />
          </ActionForm>
        </Card>
        {(key === "teachers" || key === "staff") && <StaffPanel id={id} />}
        {key === "inventory" && <InventoryPanel id={id} />}
        {key === "examinations" && <ExamPanel id={id} />}
      </div>
    </>
  );
}
