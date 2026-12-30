import { requireUser } from "@/lib/auth";
import { ResultsView } from "@/components/views";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "My results" };
export default async function Page() {
  const user = await requireUser(["STUDENT"]);
  return (<><PageHeader title="Results" /><ResultsView studentId={user.studentId ?? "-"} /></>);
}
