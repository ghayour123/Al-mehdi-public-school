/** Record-level rules against the real test database. */
import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";
import { canAccessSection, canViewStudent } from "@/lib/services/scope";
import { saveStudentAttendance } from "@/lib/services/attendance";
import { saveMarks } from "@/lib/services/exams";
import { today } from "@/lib/utils";

const as = (o: Partial<CurrentUser>) => ({ name: "t", granted: [], staffId: null, studentId: null, guardianId: null, ...o }) as CurrentUser;

beforeAll(() => { execSync("bash scripts/demo-db.sh almehdi_test", { stdio: "pipe" }); }, 120_000);

describe("record access", () => {
  it("limits students and parents to their own records", async () => {
    const [mine, other] = await db.student.findMany({ orderBy: { admissionNo: "asc" }, take: 2 });
    const guardian = await db.guardian.findFirstOrThrow({ where: { students: { some: { studentId: mine.id } } } });
    expect(await canViewStudent(as({ role: "STUDENT", studentId: mine.id }), mine.id)).toBe(true);
    expect(await canViewStudent(as({ role: "STUDENT", studentId: mine.id }), other.id)).toBe(false);
    expect(await canViewStudent(as({ role: "PARENT", guardianId: guardian.id }), mine.id)).toBe(true);
    expect(await canViewStudent(as({ role: "PARENT", guardianId: guardian.id }), other.id)).toBe(false);
    expect(await canViewStudent(as({ role: "ADMIN" }), mine.id)).toBe(false); // permission not granted
  });

  it("stops teachers acting on classes and subjects that are not theirs", async () => {
    const outsider = await db.staff.create({ data: { employeeNo: "X-1", name: "Outsider", type: "TEACHER", gender: "MALE", designation: "Teacher" } });
    const teacher = as({ role: "TEACHER", staffId: outsider.id });
    const paper = await db.examPaper.findFirstOrThrow();
    const enrollment = await db.enrollment.findFirstOrThrow({ where: { sectionId: paper.sectionId } });
    expect(await canAccessSection(teacher, paper.sectionId)).toBe(false);
    await expect(saveStudentAttendance(teacher, paper.sectionId, today(), [{ id: enrollment.id, status: "ABSENT" }], "")).rejects.toThrow(/permission/);
    await expect(saveMarks(teacher, paper.id, [{ enrollmentId: enrollment.id, obtained: 1, absent: false }])).rejects.toThrow(/own subjects/);
  });

  it("validates marks and refuses students from another section", async () => {
    const office = as({ role: "SUPER_ADMIN" });
    const paper = await db.examPaper.findFirstOrThrow();
    const mine = await db.enrollment.findFirstOrThrow({ where: { sectionId: paper.sectionId } });
    const foreign = await db.enrollment.findFirstOrThrow({ where: { sectionId: { not: paper.sectionId } } });
    await expect(saveMarks(office, paper.id, [{ enrollmentId: mine.id, obtained: paper.maxMarks + 1, absent: false }])).rejects.toThrow(/between/);
    await expect(saveMarks(office, paper.id, [{ enrollmentId: foreign.id, obtained: 1, absent: false }])).rejects.toThrow(/not in this section/);
  });
});
