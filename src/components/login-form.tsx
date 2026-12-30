import Link from "next/link";
import { ActionForm } from "./client";
import { Field } from "./ui";
import { login } from "@/app/actions/auth";

export function LoginForm({ area }: { area: "admin" | "portal" }) {
  return (
    <ActionForm action={login.bind(null, area)} submit="Sign in" className="grid gap-4">
      <Field label="Username or email" name="username" autoComplete="username" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <div className="flex justify-between text-sm">
        <Link href="/forgot-password" className="link">Forgot password?</Link>
        <Link href={area === "admin" ? "/login" : "/admin/login"} className="text-muted hover:underline">{area === "admin" ? "Portal sign-in" : "Staff office sign-in"}</Link>
      </div>
    </ActionForm>
  );
}
