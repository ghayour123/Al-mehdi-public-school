import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { isDemo, Shell } from "@/components/shell";
import { unreadCount } from "@/components/portal";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(["PARENT"]);
  const links = await db.studentGuardian.findMany({ where: { guardianId: user.guardianId ?? "-" }, include: { student: { select: { id: true, name: true } } } });
  return (
    <Shell variant="family" user={user} demo={await isDemo()} groups={[
      { items: [{ href: "/parent", label: "Dashboard", icon: "dashboard" }, { href: "/parent/announcements", label: "Announcements", icon: "announcements", badge: await unreadCount(user) }] },
      { heading: "My children", items: links.map((l) => ({ href: `/parent/children/${l.student.id}`, label: l.student.name, icon: "students" as const })) },
    ]}>{children}</Shell>
  );
}
