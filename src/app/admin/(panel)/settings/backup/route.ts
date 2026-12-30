import { readFile } from "node:fs/promises";
import path from "node:path";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";

export async function GET(req: Request) {
  await requirePermission("system.manage");
  const name = new URL(req.url).searchParams.get("file") ?? "";
  if (!/^backup-[\d-]+\.tar\.gz$/.test(name)) return new Response("Not found", { status: 404 });
  const bytes = await readFile(path.join(process.cwd(), "backups", name)).catch(() => null);
  if (!bytes) return new Response("Not found", { status: 404 });
  await audit("download-backup", "System", name);
  return new Response(new Uint8Array(bytes), { headers: { "Content-Type": "application/gzip", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store" } });
}
