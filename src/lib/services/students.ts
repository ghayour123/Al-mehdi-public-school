import "server-only";
import { z } from "zod";
import { db } from "../db";
import { UserError } from "../errors";
import { isYmd, toDate, today } from "../utils";
import type { Prisma } from "@/generated/prisma/client";

const opt = z.string().trim().max(500).optional().transform((v) => v || null);
const date = z.string().refine(isYmd, "Enter a valid date (YYYY-MM-DD)");
const idNumber = (label: string) =>
  z.string().trim().optional().transform((v) => (v ? v.replace(/\D/g, "") : null))
    .refine((v) => v === null || v.length === 13, `${label} must have 13 digits`);

export const studentSchema = z.object({
  admissionNo: z.string().trim().max(30).optional().transform((v) => v || null),
  name: z.string().trim().min(2).max(100),
  fatherName: z.string().trim().min(2).max(100),
  gender: z.enum(["MALE", "FEMALE"]),
  dob: date.refine((v) => v < today(), "Date of birth must be in the past"),
  bForm: idNumber("B-Form number"),
  address: opt, emergencyName: opt, emergencyPhone: opt,
  admissionDate: date,
  previousSchool: opt, previousRecord: opt, notes: opt,
});

export const guardianSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().transform((v) => v.replace(/[^\d+]/g, "")).refine((v) => v.length >= 7 && v.length <= 15, "Enter a valid phone number"),
  cnic: idNumber("CNIC"),
  relation: z.string().trim().min(2).max(30),
  occupation: opt,
});

export async function nextAdmissionNo(tx: Prisma.TransactionClient, year: string) {
  // Serialise number allocation so two admissions cannot receive the same number.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(8201)`;
  const last = await tx.student.findFirst({ where: { admissionNo: { startsWith: `AM-${year}-` } }, orderBy: { admissionNo: "desc" } });
  const n = last ? Number(last.admissionNo.split("-")[2]) + 1 : 1;
  return `AM-${year}-${String(n).padStart(4, "0")}`;
}

/** Link to an existing guardian (by CNIC, else phone + name) or create one. */
export async function linkGuardian(tx: Prisma.TransactionClient, studentId: string, g: z.infer<typeof guardianSchema>) {
  const { relation, ...data } = g;
  const existing = data.cnic
    ? await tx.guardian.findUnique({ where: { cnic: data.cnic } })
    : await tx.guardian.findFirst({ where: { phone: data.phone, name: { equals: data.name, mode: "insensitive" } } });
  const guardian = existing ?? (await tx.guardian.create({ data }));
  const count = await tx.studentGuardian.count({ where: { studentId } });
  await tx.studentGuardian.upsert({
    where: { studentId_guardianId: { studentId, guardianId: guardian.id } },
    create: { studentId, guardianId: guardian.id, relation, isPrimary: count === 0 },
    update: { relation },
  });
}

export async function admitStudent(
  tx: Prisma.TransactionClient,
  input: { student: z.infer<typeof studentSchema>; guardian: z.infer<typeof guardianSchema>; sectionId: string; rollNo?: string | null; customFields?: Record<string, string> },
  byName: string,
) {
  const section = await tx.section.findUnique({ where: { id: input.sectionId }, include: { _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } } });
  if (!section) throw new UserError("Choose a class and section.");
  if (section.capacity && section._count.enrollments >= section.capacity) throw new UserError("That section is full.");
  const s = input.student;
  const admissionNo = s.admissionNo ?? (await nextAdmissionNo(tx, s.admissionDate.slice(0, 4)));
  const student = await tx.student.create({
    data: { ...s, admissionNo, dob: toDate(s.dob), admissionDate: toDate(s.admissionDate), customFields: input.customFields ?? {} },
  });
  await tx.enrollment.create({
    data: { studentId: student.id, sectionId: section.id, sessionId: section.sessionId, rollNo: input.rollNo || null, startDate: toDate(s.admissionDate) },
  });
  await tx.studentEvent.create({ data: { studentId: student.id, type: "Admitted", byName, date: toDate(s.admissionDate) } });
  await linkGuardian(tx, student.id, input.guardian);
  return student;
}

/** Closes the active enrollment and (optionally) opens a new one, preserving history. */
export async function moveStudent(
  tx: Prisma.TransactionClient,
  studentId: string,
  closeAs: "MOVED" | "PROMOTED" | "RETAINED" | "LEFT" | "COMPLETED",
  targetSectionId: string | null,
) {
  const active = await tx.enrollment.findFirst({ where: { studentId, status: "ACTIVE" } });
  const target = targetSectionId ? await tx.section.findUnique({ where: { id: targetSectionId } }) : null;
  if (targetSectionId && !target) throw new UserError("Target section not found.");
  if (active && target?.id === active.sectionId) throw new UserError("The student is already in that section.");
  const now = toDate(today());
  if (active) await tx.enrollment.update({ where: { id: active.id }, data: { status: closeAs, endDate: now } });
  if (target) {
    // The new enrollment starts the day after the old one ends, so no date belongs to both.
    const start = active ? new Date(now.getTime() + 86_400_000) : now;
    await tx.enrollment.create({ data: { studentId, sectionId: target.id, sessionId: target.sessionId, startDate: start } });
  }
}
