"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { run, type ActionState } from "@/lib/action";
import { announcementsWhere } from "@/lib/services/scope";

export async function markRead(_: ActionState) {
  return run(async () => {
    const user = await requireUser(["TEACHER", "STUDENT", "PARENT"]);
    const rows = await db.announcement.findMany({ where: await announcementsWhere(user), select: { id: true } });
    await db.announcementRead.createMany({ data: rows.map((r) => ({ announcementId: r.id, userId: user.id })), skipDuplicates: true });
    revalidatePath("/", "layout");
    return "All marked as read.";
  });
}
