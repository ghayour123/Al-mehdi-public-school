import { requireUser } from "@/lib/auth";
import { Notices } from "@/components/portal";

export const metadata = { title: "Announcements" };
export default async function Page() {
  return <Notices user={await requireUser(["TEACHER"])} />;
}
