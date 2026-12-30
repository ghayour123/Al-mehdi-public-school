/** Record-level access rules. Every portal query is narrowed through these. */
import "server-only";
import { db } from "../db";
import { can, type CurrentUser } from "../auth";

export const currentSession = () => db.academicSession.findFirst({ where: { isCurrent: true } });

export async function teacherSections(staffId: string) {
  return db.section.findMany({
    where: { session: { isCurrent: true }, OR: [{ classTeacherId: staffId }, { assignments: { some: { staffId } } }] },
    include: { class: true, classTeacher: true, assignments: { include: { subject: true, staff: true } }, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } },
    orderBy: [{ class: { sortOrder: "asc" } }, { name: "asc" }],
  });
}

export async function canAccessSection(user: CurrentUser, sectionId: string) {
  if (user.role === "TEACHER" && user.staffId) {
    return !!(await db.section.findFirst({
      where: { id: sectionId, session: { isCurrent: true }, OR: [{ classTeacherId: user.staffId }, { assignments: { some: { staffId: user.staffId } } }] },
      select: { id: true },
    }));
  }
  return false;
}

export async function canViewStudent(user: CurrentUser, studentId: string): Promise<boolean> {
  switch (user.role) {
    case "SUPER_ADMIN":
    case "ADMIN":
      return can(user, "students.view");
    case "STUDENT":
      return user.studentId === studentId;
    case "PARENT":
      return !!user.guardianId && !!(await db.studentGuardian.findUnique({
        where: { studentId_guardianId: { studentId, guardianId: user.guardianId } },
      }));
    case "TEACHER":
      return !!user.staffId && !!(await db.enrollment.findFirst({
        where: {
          studentId, status: "ACTIVE", session: { isCurrent: true },
          section: { OR: [{ classTeacherId: user.staffId }, { assignments: { some: { staffId: user.staffId } } }] },
        },
        select: { id: true },
      }));
  }
}

/** Announcements the user is allowed to read now. */
export async function announcementsWhere(user: CurrentUser | null) {
  const now = new Date();
  const live = { published: true, publishAt: { lte: now }, AND: [{ OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }] };
  if (!user) return { ...live, audience: { in: ["PUBLIC" as const, "ALL" as const] }, classId: null };
  if (user.role === "SUPER_ADMIN" || user.role === "ADMIN") return live;
  const audiences =
    user.role === "TEACHER" ? (["ALL", "PUBLIC", "STAFF", "TEACHERS"] as const)
    : user.role === "STUDENT" ? (["ALL", "PUBLIC", "STUDENTS"] as const)
    : (["ALL", "PUBLIC", "PARENTS"] as const);
  const classIds = (await db.section.findMany({
    where:
      user.role === "TEACHER"
        ? { session: { isCurrent: true }, OR: [{ classTeacherId: user.staffId ?? "-" }, { assignments: { some: { staffId: user.staffId ?? "-" } } }] }
        : { enrollments: { some: { status: "ACTIVE", student: user.role === "STUDENT" ? { id: user.studentId ?? "-" } : { guardians: { some: { guardianId: user.guardianId ?? "-" } } } } } },
    select: { classId: true },
  })).map((s) => s.classId);
  return { ...live, audience: { in: [...audiences] }, OR: [{ classId: null }, { classId: { in: classIds } }] };
}
