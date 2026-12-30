import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { ActionForm } from "@/components/client";
import { Field } from "@/components/ui";
import { forgotPassword } from "@/app/actions/auth";

export const metadata = { title: "Forgot password" };
export default function Page() {
  return (
    <AuthCard title="Forgot password" text={process.env.SMTP_URL ? "Enter the email on your account." : "Please visit or phone the school office. They can issue you a new temporary password."}>
      {process.env.SMTP_URL && (
        <ActionForm action={forgotPassword} submit="Send reset link" className="grid gap-4">
          <Field label="Email" name="email" type="email" required />
        </ActionForm>
      )}
      <p className="mt-4 text-sm"><Link className="link" href="/login">Back to sign in</Link></p>
    </AuthCard>
  );
}
