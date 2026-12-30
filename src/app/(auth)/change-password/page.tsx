import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { AuthCard } from "@/components/auth-card";
import { ActionForm } from "@/components/client";
import { Field } from "@/components/ui";
import { changePassword, logout } from "@/app/actions/auth";

export const metadata = { title: "Change password" };
export default async function Page() {
  const user = await getUser();
  if (!user) redirect("/login");
  return (
    <AuthCard title="Change password" text={user.mustChangePassword ? "Replace your temporary password to continue." : "Other devices will be signed out."}>
      <ActionForm action={changePassword} submit="Change password" className="grid gap-4">
        <Field label="Current password" name="current" type="password" autoComplete="current-password" required />
        <Field label="New password" name="password" type="password" autoComplete="new-password" required hint="At least 10 characters, with letters and numbers." />
        <Field label="Repeat new password" name="confirm" type="password" autoComplete="new-password" required />
      </ActionForm>
      <form action={logout} className="mt-4"><button className="link text-sm">Sign out</button></form>
    </AuthCard>
  );
}
