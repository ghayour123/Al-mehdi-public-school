import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/client";
import { savePermissions } from "@/app/actions/system";
import { PERMISSIONS, SUPER_ONLY } from "@/lib/permissions";

export const metadata = { title: "Permissions" };
export default async function Permissions() {
  await requirePermission("roles.manage");
  const granted = new Set((await db.rolePermission.findMany({ where: { role: "ADMIN" } })).map((r) => r.permission));
  return (
    <>
      <PageHeader title="Roles and permissions" text="Choose what School Admins can do. Super Admins always have full access." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="School Admin" className="lg:col-span-2">
          <ActionForm action={savePermissions} submit="Save permissions" className="grid gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(PERMISSIONS).map(([k, label]) => <label key={k} className="flex items-start gap-2 text-sm"><input type="checkbox" name="p" value={k} defaultChecked={granted.has(k)} className="mt-0.5 size-4" />{label}</label>)}
            </div>
          </ActionForm>
        </Card>
        <div className="space-y-6">
          <Card title="Super Admin only"><ul className="list-disc pl-5 text-sm text-muted">{Object.values(SUPER_ONLY).map((l) => <li key={l}>{l}</li>)}</ul></Card>
          <Card title="Fixed portal access"><p className="text-sm text-muted">Teachers see only their assigned classes and subjects. Students see only themselves. Parents see only linked children.</p></Card>
        </div>
      </div>
    </>
  );
}
