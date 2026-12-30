import { AuthCard } from "@/components/auth-card";
import { ActionForm } from "@/components/client";
import { Field } from "@/components/ui";
import { resetPassword } from "@/app/actions/auth";
import { str, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Reset password" };
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const token = str((await searchParams).token);
  return (
    <AuthCard title="Choose a new password" text="At least 10 characters, with letters and numbers.">
      <ActionForm action={resetPassword.bind(null, token)} className="grid gap-4">
        <Field label="New password" name="password" type="password" autoComplete="new-password" required />
        <Field label="Repeat new password" name="confirm" type="password" autoComplete="new-password" required />
      </ActionForm>
    </AuthCard>
  );
}
