import "server-only";
import { db } from "../db";
import { hashPassword, verifyPassword } from "../password";
import { UserError } from "../errors";

const GENERIC = "Wrong username or password. After 5 failed attempts an account is locked for 15 minutes.";
let dummy: Promise<string> | undefined;

/** Verifies credentials with account lockout. The message never reveals whether an account exists. */
export async function authenticate(identifier: string, password: string, roles: string[]) {
  const id = identifier.trim().toLowerCase();
  const user = await db.user.findFirst({ where: { OR: [{ username: id }, { email: id }] } });
  if (!user) {
    await verifyPassword(password, await (dummy ??= hashPassword("not-a-real-password"))); // equalise timing
    throw new UserError(GENERIC);
  }
  if (user.lockedUntil && user.lockedUntil > new Date()) throw new UserError(GENERIC);
  if (!(await verifyPassword(password, user.passwordHash))) {
    const failed = user.failedLogins + 1;
    await db.user.update({ where: { id: user.id }, data: failed >= 5 ? { failedLogins: 0, lockedUntil: new Date(Date.now() + 15 * 60_000) } : { failedLogins: failed } });
    throw new UserError(GENERIC);
  }
  if (!user.active || !roles.includes(user.role)) throw new UserError(GENERIC);
  await db.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } });
  return user;
}
