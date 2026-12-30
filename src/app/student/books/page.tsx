import { requireUser } from "@/lib/auth";
import { BooksView } from "@/components/views";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "My books" };
export default async function Page() {
  const user = await requireUser(["STUDENT"]);
  return (<><PageHeader title="My books" /><BooksView studentId={user.studentId ?? "-"} /></>);
}
