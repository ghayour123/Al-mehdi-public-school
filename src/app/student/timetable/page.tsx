import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { TimetableView } from "@/components/views";
import { PrintButton } from "@/components/client";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "My timetable" };
export default async function Page() {
  const user = await requireUser(["STUDENT"]);
  const e = await db.enrollment.findFirst({ where: { studentId: user.studentId ?? "-", status: "ACTIVE" } });
  return (<><PageHeader title="Timetable"><PrintButton /></PageHeader><Card>{e ? <TimetableView sectionId={e.sectionId} /> : <EmptyState title="Not enrolled" />}</Card></>);
}
