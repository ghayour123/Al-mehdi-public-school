import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Card, DataTable, Info, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/client";
import { backupNow } from "@/app/actions/system";
import { fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Backups and system" };
export default async function Settings() {
  await requirePermission("system.manage");
  const dir = path.join(process.cwd(), "backups");
  const names = (await readdir(dir).catch(() => [])).filter((n) => n.endsWith(".tar.gz")).sort().reverse();
  const files = await Promise.all(names.slice(0, 30).map(async (n) => ({ id: n, size: (await stat(path.join(dir, n))).size, at: (await stat(path.join(dir, n))).mtime })));
  const [users, sessions] = await Promise.all([db.user.count(), db.session.count({ where: { expiresAt: { gt: new Date() } } })]);
  return (
    <>
      <PageHeader title="Backups and system" />
      <div className="space-y-6">
        <Card title="System">
          <Info items={[["User accounts", users], ["Open sessions", sessions], ["Email password reset", process.env.SMTP_URL ? "Configured" : "Not configured"], ["Environment", process.env.NODE_ENV]]} />
        </Card>
        <Card title="Backups">
          <p className="mb-3 text-sm text-muted">A backup holds the database and uploaded files. It contains private data: store copies securely, off this computer. Restoring is done from the server (see deployment guide).</p>
          <ActionForm action={backupNow} submit="Create backup now" />
          <div className="mt-4">
            <DataTable rows={files} empty="No backups yet" columns={[
              { label: "File", render: (f) => <a className="link" href={`/admin/settings/backup?file=${f.id}`}>{f.id}</a> },
              { label: "Size", render: (f) => `${(f.size / 1024 / 1024).toFixed(2)} MB` }, { label: "Created", render: (f) => fmtDateTime(f.at) },
            ]} />
          </div>
        </Card>
      </div>
    </>
  );
}
