import { requireUser } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import { PrintButton } from "@/components/client";
import { TimetableView } from "@/components/views";

export const metadata = { title: "My timetable" };
export default async function Page() {
  const user = await requireUser(["TEACHER"]);
  return (<><PageHeader title="My timetable"><PrintButton /></PageHeader><Card><TimetableView staffId={user.staffId ?? "-"} /></Card></>);
}
