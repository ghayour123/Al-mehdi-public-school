import { can, requireUser } from "@/lib/auth";
import type { Permission } from "@/lib/permissions";
import { isDemo, Shell, type NavGroup } from "@/components/shell";

type Item = NavGroup["items"][number] & { need?: Permission };
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(["SUPER_ADMIN", "ADMIN"]);
  const item = (href: string, label: string, icon: Item["icon"], need?: Permission): Item => ({ href: `/admin/${href}`, label, icon, need });
  const groups: { heading?: string; items: Item[] }[] = [
    { items: [item("dashboard", "Dashboard", "dashboard")] },
    { heading: "People", items: [item("students", "Students", "students", "students.view"), item("admissions", "Admissions & messages", "admissions", "admissions.manage"), item("teachers", "Teachers", "teachers", "staff.view"), item("staff", "Other staff", "staff", "staff.view"), item("promotion", "Promotion", "results", "students.manage")] },
    { heading: "Academics", items: [item("sessions", "Sessions", "sessions", "classes.manage"), item("classes", "Classes", "classes", "classes.manage"), item("sections", "Sections", "classes", "classes.manage"), item("subjects", "Subjects", "subjects", "classes.manage"), item("attendance", "Attendance", "attendance", "attendance.manage"), item("timetable", "Timetable", "timetable", "timetable.manage"), item("examinations", "Examinations", "exams", "exams.manage"), item("marks", "Marks", "marks", "exams.manage"), item("results", "Results", "results", "exams.manage"), item("grading", "Grading rules", "settings", "exams.manage")] },
    { heading: "Operations", items: [item("inventory", "Books & inventory", "inventory", "inventory.manage"), item("announcements", "Announcements", "announcements", "announcements.manage"), item("reports", "Reports", "reports", "reports.view"), item("pef", "PEF records", "pef", "pef.manage")] },
    { heading: "Website", items: [item("website", "Page content", "website", "website.manage"), item("events", "Events", "events", "website.manage"), item("gallery", "Gallery", "gallery", "website.manage"), item("facilities", "Facilities", "classes", "website.manage"), item("testimonials", "Testimonials", "announcements", "website.manage")] },
    { heading: "System", items: [item("users", "Administrators", "users", "users.manage"), item("permissions", "Permissions", "permissions", "roles.manage"), item("audit", "Audit log", "audit", "audit.view"), item("settings", "Backups & system", "settings", "system.manage")] },
  ];
  return <Shell user={user} demo={await isDemo()} groups={groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.need || can(user, i.need)) }))}>{children}</Shell>;
}
