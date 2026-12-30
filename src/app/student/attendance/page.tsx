import { requireUser } from "@/lib/auth";
import { AttendanceView } from "@/components/views";
import { PageHeader } from "@/components/ui";
import { str, type SearchParams } from "@/lib/utils";

export const metadata = { title: "My attendance" };
export default async function Page({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser(["STUDENT"]);
  return (<><PageHeader title="Attendance" /><AttendanceView studentId={user.studentId ?? "-"} month={str((await searchParams).month)} /></>);
}
