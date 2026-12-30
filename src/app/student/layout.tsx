import { requireUser } from "@/lib/auth";
import { isDemo, Shell } from "@/components/shell";
import { unreadCount } from "@/components/portal";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(["STUDENT"]);
  return (
    <Shell variant="family" user={user} demo={await isDemo()} groups={[{ items: [
      { href: "/student", label: "My profile", icon: "dashboard" }, { href: "/student/attendance", label: "Attendance", icon: "attendance" },
      { href: "/student/results", label: "Results", icon: "results" }, { href: "/student/timetable", label: "Timetable", icon: "timetable" },
      { href: "/student/books", label: "My books", icon: "inventory" }, { href: "/student/announcements", label: "Announcements", icon: "announcements", badge: await unreadCount(user) },
    ] }]}>{children}</Shell>
  );
}
