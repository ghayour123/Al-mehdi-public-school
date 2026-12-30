import type { Role } from "@/generated/prisma/enums";

export const PERMISSIONS = {
  "students.view": "View student and guardian records",
  "students.manage": "Add, edit, promote and import students",
  "staff.view": "View staff records",
  "staff.manage": "Manage teachers and staff",
  "classes.manage": "Manage sessions, classes, sections, subjects",
  "attendance.manage": "Mark and correct attendance",
  "exams.manage": "Manage examinations, marks and results",
  "timetable.manage": "Manage timetables",
  "inventory.manage": "Manage books and inventory",
  "announcements.manage": "Manage announcements",
  "admissions.manage": "Handle admission inquiries and messages",
  "website.manage": "Manage website content, events and gallery",
  "reports.view": "View and export reports",
  "pef.manage": "Manage PEF records, fields and templates",
} as const;

export const SUPER_ONLY = {
  "users.manage": "Manage administrator accounts",
  "roles.manage": "Manage role permissions",
  "audit.view": "View audit log",
  "system.manage": "Backups and system settings",
} as const;

export type Permission = keyof typeof PERMISSIONS | keyof typeof SUPER_ONLY;
export const ADMIN_DEFAULTS = Object.keys(PERMISSIONS) as Permission[];

/** Super Admin has everything; School Admin only what is granted; portal roles have no admin permissions. */
export function hasPermission(role: Role, granted: readonly string[], permission: Permission): boolean {
  if (role === "SUPER_ADMIN") return true;
  if (role !== "ADMIN" || permission in SUPER_ONLY) return false;
  return granted.includes(permission);
}

export const HOME: Record<Role, string> = {
  SUPER_ADMIN: "/admin/dashboard",
  ADMIN: "/admin/dashboard",
  TEACHER: "/teacher",
  STUDENT: "/student",
  PARENT: "/parent",
};
export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "School Admin",
  TEACHER: "Teacher",
  STUDENT: "Student",
  PARENT: "Parent / Guardian",
};
