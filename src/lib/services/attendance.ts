import "server-only";
import { db } from "../db";
import { can, type CurrentUser } from "../auth";
import { Forbidden, UserError } from "../errors";
import { isYmd, today, toDate, pct } from "../utils";
import type { AttendanceStatus } from "@/generated/prisma/enums";
import { canAccessSection } from "./scope";

export const STATUSES: AttendanceStatus[] = ["PRESENT", "ABSENT", "LEAVE", "LATE"];
const TEACHER_EDIT_DAYS = 7;

export async function assertCanMark(user: CurrentUser, sectionId: string, date: string) {
  if (!isYmd(date) || date > today()) throw new UserError("Choose today or an earlier date.");
  const section = await db.section.findUnique({ where: { id: sectionId }, include: { session: true, class: true } });
  if (!section) throw new UserError("Section not found.");
  const d = toDate(date);
  if (d < section.session.startDate || d > section.session.endDate) throw new UserError("That date is outside the academic session.");
  if (can(user, "attendance.manage")) return section;
  if (!(await canAccessSection(user, sectionId))) throw new Forbidden();
  if ((toDate(today()).getTime() - d.getTime()) / 86_400_000 > TEACHER_EDIT_DAYS)
    throw new Forbidden(`Teachers can change attendance for the last ${TEACHER_EDIT_DAYS} days only. Ask the office.`);
  return section;
}

type Entry = { id: string; status: AttendanceStatus };

export async function saveStudentAttendance(user: CurrentUser, sectionId: string, date: string, entries: Entry[], reason: string) {
  const section = await assertCanMark(user, sectionId, date);
  const d = toDate(date);
  const enrolled = await db.enrollment.findMany({
    where: { sectionId, startDate: { lte: d }, OR: [{ endDate: null }, { endDate: { gte: d } }] },
    include: { student: { select: { name: true, admissionNo: true } }, attendance: { where: { date: d } } },
  });
  const byId = new Map(enrolled.map((e) => [e.id, e]));
  const changes = entries.filter((x) => {
    const e = byId.get(x.id);
    if (!e) throw new Forbidden("A student is not in this section on that date.");
    return e.attendance[0]?.status !== x.status;
  });
  const corrections = changes.filter((x) => byId.get(x.id)!.attendance[0]);
  if (corrections.length && reason.trim().length < 3) throw new UserError("Give a reason for correcting saved attendance.");
  await db.$transaction([
    ...changes.map((x) => db.studentAttendance.upsert({
      where: { enrollmentId_date: { enrollmentId: x.id, date: d } },
      create: { enrollmentId: x.id, date: d, status: x.status, markedBy: user.name },
      update: { status: x.status, markedBy: user.name },
    })),
    ...corrections.map((x) => {
      const e = byId.get(x.id)!;
      return db.attendanceChange.create({
        data: {
          kind: "student", subject: `${e.student.name} (${e.student.admissionNo}) · ${section.class.name} ${section.name}`,
          date: d, oldStatus: e.attendance[0].status, newStatus: x.status, reason: reason.trim(), byName: user.name,
        },
      });
    }),
  ]);
  return { saved: changes.length, corrected: corrections.length };
}

export async function saveStaffAttendance(user: CurrentUser, date: string, entries: Entry[], reason: string) {
  if (!can(user, "attendance.manage")) throw new Forbidden();
  if (!isYmd(date) || date > today()) throw new UserError("Choose today or an earlier date.");
  const d = toDate(date);
  const staff = await db.staff.findMany({ include: { attendance: { where: { date: d } } } });
  const byId = new Map(staff.map((s) => [s.id, s]));
  const changes = entries.filter((x) => byId.has(x.id) && byId.get(x.id)!.attendance[0]?.status !== x.status);
  const corrections = changes.filter((x) => byId.get(x.id)!.attendance[0]);
  if (corrections.length && reason.trim().length < 3) throw new UserError("Give a reason for correcting saved attendance.");
  await db.$transaction([
    ...changes.map((x) => db.staffAttendance.upsert({
      where: { staffId_date: { staffId: x.id, date: d } },
      create: { staffId: x.id, date: d, status: x.status, markedBy: user.name },
      update: { status: x.status, markedBy: user.name },
    })),
    ...corrections.map((x) => db.attendanceChange.create({
      data: { kind: "staff", subject: byId.get(x.id)!.name, date: d, oldStatus: byId.get(x.id)!.attendance[0].status, newStatus: x.status, reason: reason.trim(), byName: user.name },
    })),
  ]);
  return { saved: changes.length, corrected: corrections.length };
}

/** Present + late count as attended. */
export function tally(records: { status: AttendanceStatus }[]) {
  const c = { PRESENT: 0, ABSENT: 0, LEAVE: 0, LATE: 0 };
  for (const r of records) c[r.status]++;
  return { ...c, total: records.length, percent: pct(c.PRESENT + c.LATE, records.length) };
}

export function monthRange(month: string) {
  const m = /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : today().slice(0, 7);
  const start = toDate(`${m}-01`);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  return { month: m, start, end, days: Math.round((end.getTime() - start.getTime()) / 86_400_000) };
}
