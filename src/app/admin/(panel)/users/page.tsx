import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Badge, DataTable, Field, PageHeader, Select } from "@/components/ui";
import { ActionForm, Modal } from "@/components/client";
import { createAdmin, resetAdmin, toggleAdmin } from "@/app/actions/system";
import { ROLE_LABEL } from "@/lib/permissions";
import { fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Administrators" };
export default async function Users() {
  const me = await requirePermission("users.manage");
  const users = await db.user.findMany({ where: { role: { in: ["ADMIN", "SUPER_ADMIN"] } }, orderBy: { name: "asc" } });
  return (
    <>
      <PageHeader title="Administrators" text="Teacher, student and parent logins are managed from their profiles.">
        <Modal label="Add administrator" title="Add administrator">
          <ActionForm action={createAdmin} submit="Create" className="grid gap-3">
            <Field label="Full name" name="name" required />
            <Field label="Username" name="username" required />
            <Field label="Email (for password reset)" name="email" type="email" />
            <Select name="role" label="Role" options={[{ value: "ADMIN", label: "School Admin" }, { value: "SUPER_ADMIN", label: "Super Admin" }]} />
          </ActionForm>
        </Modal>
      </PageHeader>
      <div className="card">
        <DataTable rows={users} columns={[
          { label: "Name", render: (u) => u.name },
          { label: "Username", render: (u) => <span className="font-mono">{u.username}</span> },
          { label: "Role", render: (u) => ROLE_LABEL[u.role] },
          { label: "Last sign-in", render: (u) => fmtDateTime(u.lastLoginAt) },
          { label: "Status", render: (u) => <Badge>{u.active ? "Active" : "Inactive"}</Badge> },
          { label: "Actions", render: (u) => u.id === me.id ? <span className="text-muted">You</span> : (
            <span className="flex gap-2">
              <Modal label="Reset password" title={`Reset password for ${u.name}?`} className="btn-secondary btn-sm"><ActionForm action={resetAdmin.bind(null, u.id)} submit="Reset password" /></Modal>
              <Modal label={u.active ? "Deactivate" : "Activate"} title={`${u.active ? "Deactivate" : "Activate"} ${u.name}?`} className={u.active ? "btn-danger btn-sm" : "btn-secondary btn-sm"}>
                <ActionForm action={toggleAdmin.bind(null, u.id, !u.active)} submit="Confirm" />
              </Modal>
            </span>
          ) },
        ]} />
      </div>
    </>
  );
}
