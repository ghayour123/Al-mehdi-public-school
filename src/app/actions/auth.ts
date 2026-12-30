"use server";
import { redirect } from "next/navigation";
import nodemailer from "nodemailer";
import { db } from "@/lib/db";
import { clientIp, createSession, destroySession, getUser, newToken, sha256 } from "@/lib/auth";
import { run, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { UserError } from "@/lib/errors";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/password";
import { HOME } from "@/lib/permissions";
import { allow } from "@/lib/rate-limit";
import { authenticate } from "@/lib/services/login";

const s = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function login(area: "admin" | "portal", _: ActionState, form: FormData) {
  return run(async () => {
    if (!(await allow(`login:${await clientIp()}`, 100, 600))) throw new UserError("Too many attempts. Please wait a few minutes.");
    const roles = area === "admin" ? ["SUPER_ADMIN", "ADMIN"] : ["TEACHER", "STUDENT", "PARENT"];
    const user = await authenticate(s(form, "username"), s(form, "password"), roles);
    await createSession(user.id);
    await audit("login", "User", user.id, undefined, user);
    redirect(user.mustChangePassword ? "/change-password" : HOME[user.role]);
  });
}

export async function logout() {
  const user = await getUser();
  await destroySession();
  redirect(user && (user.role === "ADMIN" || user.role === "SUPER_ADMIN") ? "/admin/login" : "/login");
}

export async function changePassword(_: ActionState, form: FormData) {
  return run(async () => {
    const user = await getUser();
    if (!user) redirect("/login");
    const next = s(form, "password");
    const problem = passwordProblem(next);
    if (problem) throw new UserError(problem);
    if (next !== s(form, "confirm")) throw new UserError("The two new passwords do not match.");
    if (!(await allow(`pw:${user.id}`, 10, 900))) throw new UserError("Too many attempts. Please wait.");
    const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(s(form, "current"), row.passwordHash))) throw new UserError("Current password is wrong.");
    if (s(form, "current") === next) throw new UserError("Choose a different password.");
    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next), mustChangePassword: false } }),
      db.session.deleteMany({ where: { userId: user.id, id: { not: user.sessionId } } }),
    ]);
    await audit("change-password", "User", user.id);
    redirect(HOME[user.role]);
  });
}

export async function forgotPassword(_: ActionState, form: FormData) {
  return run(async () => {
    if (!process.env.SMTP_URL) throw new UserError("Email is not set up. Please ask the school office to reset your password.");
    if (!(await allow(`forgot:${await clientIp()}`, 5, 3600))) throw new UserError("Too many requests. Try again later.");
    const email = s(form, "email").trim().toLowerCase();
    const user = email ? await db.user.findFirst({ where: { email, active: true } }) : null;
    if (user) {
      const token = newToken();
      await db.passwordReset.create({ data: { id: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + 30 * 60_000) } });
      await nodemailer.createTransport(process.env.SMTP_URL).sendMail({
        from: process.env.MAIL_FROM, to: email, subject: "Reset your school portal password",
        text: `Open this link within 30 minutes to choose a new password:\n${process.env.APP_URL}/reset-password?token=${token}\n\nIf you did not ask for this, ignore this email.`,
      });
    }
    return "If that email belongs to an account, a reset link has been sent.";
  });
}

export async function resetPassword(token: string, _: ActionState, form: FormData) {
  return run(async () => {
    const next = s(form, "password");
    const problem = passwordProblem(next);
    if (problem) throw new UserError(problem);
    if (next !== s(form, "confirm")) throw new UserError("The two passwords do not match.");
    const id = sha256(token);
    const used = await db.passwordReset.updateMany({ where: { id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (!used.count) throw new UserError("This link is invalid or has expired.");
    const reset = await db.passwordReset.findUniqueOrThrow({ where: { id } });
    await db.$transaction([
      db.user.update({ where: { id: reset.userId }, data: { passwordHash: await hashPassword(next), mustChangePassword: false, failedLogins: 0, lockedUntil: null } }),
      db.session.deleteMany({ where: { userId: reset.userId } }),
    ]);
    redirect("/login");
  });
}
