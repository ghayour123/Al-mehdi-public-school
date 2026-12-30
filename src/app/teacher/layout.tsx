import { requireUser } from "@/lib/auth";
import { isDemo, Shell } from "@/components/shell";
import { unreadCount } from "@/components/portal";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(["TEACHER"]);
  return (
    <Shell variant="teacher" user={user} demo={await isDemo()} groups={[{ items: [
      { href: "/teacher", label: "Dashboard", icon: "dashboard" }, { href: "/teacher/classes", label: "My classes", icon: "classes" },
      { href: "/teacher/attendance", label: "Attendance", icon: "attendance" }, { href: "/teacher/marks", label: "Marks entry", icon: "marks" },
      { href: "/teacher/timetable", label: "Timetable", icon: "timetable" }, { href: "/teacher/announcements", label: "Announcements", icon: "announcements", badge: await unreadCount(user) },
    ] }]}>{children}</Shell>
  );
}
