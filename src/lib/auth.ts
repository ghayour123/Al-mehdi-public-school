import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import type { Role } from "@/generated/prisma/enums";
import { db } from "./db";
import { hasPermission, HOME, type Permission } from "./permissions";

export const COOKIE = "am_session";
const IDLE_MS = 8 * 3600_000;
const MAX_MS = 7 * 24 * 3600_000;
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");

export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
}

export async function createSession(userId: string) {
  const token = newToken();
  await db.session.create({
    data: {
      id: sha256(token), userId, expiresAt: new Date(Date.now() + MAX_MS),
      ip: await clientIp(), userAgent: (await headers()).get("user-agent")?.slice(0, 200),
    },
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: MAX_MS / 1000,
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: sha256(token) } });
  jar.delete(COOKIE);
}

export const getUser = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { id: sha256(token) },
    include: { user: { include: { staff: { select: { id: true } }, student: { select: { id: true } }, guardian: { select: { id: true } } } } },
  });
  const now = Date.now();
  if (!s || !s.user.active || s.expiresAt.getTime() < now || now - s.lastSeenAt.getTime() > IDLE_MS) return null;
  if (now - s.lastSeenAt.getTime() > 60_000) await db.session.updateMany({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
  const granted = (await db.rolePermission.findMany({ where: { role: s.user.role } })).map((r) => r.permission);
  const { passwordHash: _, staff, student, guardian, ...user } = s.user;
  return { ...user, staffId: staff?.id ?? null, studentId: student?.id ?? null, guardianId: guardian?.id ?? null, granted, sessionId: s.id };
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getUser>>>;
export const can = (user: CurrentUser, permission: Permission) => hasPermission(user.role, user.granted, permission);

/** Every protected page, action and route handler starts with one of these. */
export async function requireUser(roles?: Role[]) {
  const user = await getUser();
  if (!user) redirect(roles?.some((r) => r === "ADMIN" || r === "SUPER_ADMIN") ? "/admin/login" : "/login");
  if (user.mustChangePassword) redirect("/change-password");
  if (roles && !roles.includes(user.role)) redirect(HOME[user.role]);
  return user;
}

export async function requirePermission(permission: Permission) {
  const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
  if (!can(user, permission)) notFound();
  return user;
}
