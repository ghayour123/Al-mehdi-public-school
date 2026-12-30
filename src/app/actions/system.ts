"use server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { run, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { UserError } from "@/lib/errors";
import { hashPassword, temporaryPassword } from "@/lib/password";
import { PERMISSIONS } from "@/lib/permissions";
import { resetToTemporary, setAccountActive } from "@/lib/services/accounts";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const done = () => revalidatePath("/admin", "layout");

export async function createAdmin(_: ActionState, form: FormData): Promise<ActionState> {
  return run(async () => {
    await requirePermission("users.manage");
    const data = z.object({
      name: z.string().min(2).max(100),
      username: z.string().toLowerCase().regex(/^[a-z0-9._-]{3,30}$/, "3–30 letters, digits, dot, dash or underscore"),
      email: z.union([z.literal(""), z.string().email()]),
      role: z.enum(["ADMIN", "SUPER_ADMIN"]),
    }).parse({ name: s(form, "name"), username: s(form, "username"), email: s(form, "email"), role: s(form, "role") });
    const password = temporaryPassword();
    const user = await db.user.create({ data: { ...data, email: data.email.toLowerCase() || null, passwordHash: await hashPassword(password) } });
    await audit("create-admin", "User", user.id, { username: data.username, role: data.role });
    done();
    return { message: "Administrator created. The password is shown only once.", detail: `Username: ${data.username}\nTemporary password: ${password}` };
  });
}

export async function resetAdmin(userId: string, _: ActionState): Promise<ActionState> {
  return run(async () => {
    const me = await requirePermission("users.manage");
    if (me.id === userId) throw new UserError("Use “Change password” for your own account.");
    const r = await resetToTemporary(userId, ["ADMIN", "SUPER_ADMIN"]);
    return { message: "Password reset. Shown only once.", detail: `Username: ${r.username}\nTemporary password: ${r.password}` };
  });
}

export async function toggleAdmin(userId: string, active: boolean, _: ActionState) {
  return run(async () => {
    const me = await requirePermission("users.manage");
    if (me.id === userId) throw new UserError("You cannot deactivate yourself.");
    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") throw new UserError("Not an administrator.");
    await setAccountActive(userId, active);
    await audit(active ? "activate" : "deactivate", "User", userId);
    done();
    return active ? "Account activated." : "Account deactivated and signed out.";
  });
}

export async function savePermissions(_: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission("roles.manage");
    const granted = form.getAll("p").map(String).filter((p) => Object.hasOwn(PERMISSIONS, p));
    await db.$transaction([
      db.rolePermission.deleteMany({ where: { role: "ADMIN" } }),
      db.rolePermission.createMany({ data: granted.map((permission) => ({ role: "ADMIN" as const, permission })) }),
    ]);
    await audit("permissions", "Role", "ADMIN", { granted });
    done();
    return "School Admin permissions updated.";
  });
}

export async function backupNow(_: ActionState) {
  return run(async () => {
    await requirePermission("system.manage");
    try {
      await promisify(execFile)("bash", [path.join(process.cwd(), "scripts/backup.sh")], { timeout: 300_000, env: process.env });
    } catch (e) {
      console.error(e);
      throw new UserError("Backup failed. Check that pg_dump is installed (see docs/DEPLOYMENT.md).");
    }
    await audit("backup", "System");
    done();
    return "Backup created.";
  });
}
