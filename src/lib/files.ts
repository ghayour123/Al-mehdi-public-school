import "server-only";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { db } from "./db";
import { UserError } from "./errors";
import { sniff } from "./sniff";

export const storageDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR || "./storage");
export const filePath = (storedName: string) => path.join(storageDir(), path.basename(storedName));

export async function saveUpload(
  file: File,
  opts: { isPublic?: boolean; images?: boolean; studentId?: string; staffId?: string; category?: string } = {},
) {
  const max = 8 * 1024 * 1024;
  if (file.size > max) throw new UserError("Files must be 8 MB or smaller.");
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = sniff(bytes);
  if (!type || (opts.images && !type.mime.startsWith("image/")))
    throw new UserError(opts.images ? "Upload a JPG, PNG or WebP image." : "Upload a JPG, PNG, WebP or PDF file.");
  const storedName = `${randomUUID()}.${type.ext}`;
  await mkdir(storageDir(), { recursive: true });
  await writeFile(filePath(storedName), bytes);
  return db.storedFile.create({
    data: {
      storedName, mime: type.mime, size: bytes.length, originalName: file.name.slice(0, 150),
      isPublic: opts.isPublic ?? false, studentId: opts.studentId, staffId: opts.staffId, category: opts.category,
    },
  });
}

export async function removeFile(id: string | null | undefined) {
  if (!id) return;
  const f = await db.storedFile.findUnique({ where: { id } });
  if (!f) return;
  await db.storedFile.delete({ where: { id } });
  await unlink(filePath(f.storedName)).catch(() => {});
}
