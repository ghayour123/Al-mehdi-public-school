import "server-only";
import { db } from "../db";
import { hashPassword, temporaryPassword } from "../password";
import { UserError } from "../errors";
import { audit } from "../audit";
import type { Role } from "@/generated/prisma/enums";

const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9._-]/g, "");

async function freeUsername(base: string) {
  const b = clean(base) || "user";
  for (let i = 0; i < 100; i++) {
    const u = i ? `${b}-${i + 1}` : b;
    if (!(await db.user.findUnique({ where: { username: u } }))) return u;
  }
  throw new UserError("Could not generate a username.");
}

/** Creates a portal login for a student, guardian or staff member and returns the one-time password. */
export async function createPortalAccount(kind: "student" | "guardian" | "staff", id: string) {
  let name: string, base: string, role: Role, email: string | null = null;
  if (kind === "student") {
    const s = await db.student.findUniqueOrThrow({ where: { id } });
    if (s.userId) throw new UserError("This student already has a login.");
    if (s.status !== "ACTIVE") throw new UserError("Only active students can have a login.");
    [name, base, role] = [s.name, s.admissionNo, "STUDENT"];
  } else if (kind === "guardian") {
    const g = await db.guardian.findUniqueOrThrow({ where: { id } });
    if (g.userId) throw new UserError("This guardian already has a login.");
    [name, base, role, email] = [g.name, g.phone, "PARENT", g.email];
  } else {
    const s = await db.staff.findUniqueOrThrow({ where: { id } });
    if (s.userId) throw new UserError("This person already has a login.");
    if (s.type !== "TEACHER" || !s.active) throw new UserError("Portal logins are for active teachers.");
    [name, base, role, email] = [s.name, s.employeeNo, "TEACHER", s.email];
  }
  if (email && (await db.user.findUnique({ where: { email: email.toLowerCase() } }))) email = null;
  const password = temporaryPassword();
  const username = await freeUsername(base);
  const user = await db.user.create({ data: { username, name, role, email: email?.toLowerCase() ?? null, passwordHash: await hashPassword(password) } });
  const link = { where: { id }, data: { userId: user.id } };
  if (kind === "student") await db.student.update(link);
  else if (kind === "guardian") await db.guardian.update(link);
  else await db.staff.update(link);
  await audit("create-login", "User", user.id, { username, role });
  return { username, password };
}

export async function resetToTemporary(userId: string, allowed: Role[]) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!allowed.includes(user.role)) throw new UserError("You cannot reset this account.");
  const password = temporaryPassword();
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLogins: 0, lockedUntil: null } }),
    db.session.deleteMany({ where: { userId } }),
  ]);
  await audit("reset-password", "User", userId, { username: user.username });
  return { username: user.username, password };
}

export async function setAccountActive(userId: string | null | undefined, active: boolean) {
  if (!userId) return;
  await db.user.update({ where: { id: userId }, data: { active } });
  if (!active) await db.session.deleteMany({ where: { userId } });
}
