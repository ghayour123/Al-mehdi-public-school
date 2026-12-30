import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { HOME } from "@/lib/permissions";
import { AuthCard } from "@/components/auth-card";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Administration sign in" };
export default async function Page() {
  const user = await getUser();
  if (user) redirect(HOME[user.role]);
  return <AuthCard title="Administration" text="Authorised school office staff only."><LoginForm area="admin" /></AuthCard>;
}
