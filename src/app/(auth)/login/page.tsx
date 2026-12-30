import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { HOME } from "@/lib/permissions";
import { AuthCard } from "@/components/auth-card";
import { LoginForm } from "@/components/login-form";

export const metadata = { title: "Portal sign in" };
export default async function Page() {
  const user = await getUser();
  if (user) redirect(HOME[user.role]);
  return <AuthCard title="School portal" text="For teachers, students and parents."><LoginForm area="portal" /></AuthCard>;
}
