import { readFile } from "node:fs/promises";
import { db } from "@/lib/db";
import { can, getUser } from "@/lib/auth";
import { filePath } from "@/lib/files";
import { canViewStudent } from "@/lib/services/scope";

const deny = () => new Response("Not found", { status: 404 });

/** Every upload is served here so access can be checked per file. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await db.storedFile.findUnique({ where: { id } });
  if (!f) return deny();

  let isPublic = f.isPublic;
  if (isPublic) {
    // Unpublishing website media hides the file too, not only the listing.
    const hidden = (await db.galleryItem.count({ where: { imageId: id, published: false } })) + (await db.event.count({ where: { imageId: id, published: false } }));
    if (hidden) isPublic = false;
  } else if (await db.staff.findFirst({ where: { photoId: id, showOnWebsite: true, active: true }, select: { id: true } })) {
    isPublic = true;
  }

  if (!isPublic) {
    const user = await getUser();
    if (!user || user.mustChangePassword) return deny();
    const admin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
    const photoOf = await db.student.findFirst({ where: { photoId: id }, select: { id: true } });
    let ok = false;
    if (f.studentId) ok = admin && can(user, "students.view");
    else if (f.staffId) ok = admin && can(user, "staff.view");
    else if (photoOf) ok = await canViewStudent(user, photoOf.id);
    else if (await db.staff.findFirst({ where: { photoId: id } })) ok = admin && can(user, "staff.view");
    else if (await db.officeDocument.findFirst({ where: { fileId: id } })) ok = admin && can(user, "pef.manage");
    else ok = admin && can(user, "website.manage");
    if (!ok) return deny();
  }

  try {
    const bytes = await readFile(filePath(f.storedName));
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": f.mime,
        "Content-Disposition": `inline; filename="${f.originalName.replace(/[^\w.\- ]/g, "_")}"`,
        "Cache-Control": isPublic ? "public, max-age=300" : "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return deny();
  }
}
