"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { run, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { UserError } from "@/lib/errors";
import { removeFile, saveUpload } from "@/lib/files";
import { admitStudent, guardianSchema, linkGuardian, moveStudent, studentSchema } from "@/lib/services/students";
import { importStudents } from "@/lib/services/import";
import { setAccountActive } from "@/lib/services/accounts";
import { isYmd, toDate, title } from "@/lib/utils";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const obj = (f: FormData, prefix = "") => Object.fromEntries([...f.entries()].filter(([k, v]) => k.startsWith(prefix) && typeof v === "string").map(([k, v]) => [k.slice(prefix.length), v]));
const done = () => revalidatePath("/", "layout");

async function customValues(form: FormData) {
  const out: Record<string, string> = {};
  for (const f of await db.customField.findMany({ where: { active: true } })) {
    const v = s(form, `cf:${f.key}`).slice(0, 500);
    if (f.required && !v) throw new UserError(`${f.label} is required.`);
    if (v && f.type === "number" && isNaN(Number(v))) throw new UserError(`${f.label} must be a number.`);
    if (v && f.type === "date" && !isYmd(v)) throw new UserError(`${f.label} must be a date.`);
    if (v && f.type === "select" && !f.options?.split(",").map((o) => o.trim()).includes(v)) throw new UserError(`${f.label}: invalid choice.`);
    out[f.key] = v;
  }
  return out;
}

async function photo(form: FormData) {
  const file = form.get("photo");
  return file instanceof File && file.size ? (await saveUpload(file, { images: true })).id : undefined;
}

export async function createStudent(inquiryId: string | null, _: ActionState, form: FormData) {
  return run(async () => {
    const user = await requirePermission("students.manage");
    const input = { student: studentSchema.parse(obj(form)), guardian: guardianSchema.parse(obj(form, "g:")), sectionId: s(form, "sectionId"), rollNo: s(form, "rollNo"), customFields: await customValues(form) };
    const photoId = await photo(form);
    let student;
    try {
      student = await db.$transaction(async (tx) => {
        const st = await admitStudent(tx, input, user.name);
        if (photoId) await tx.student.update({ where: { id: st.id }, data: { photoId } });
        if (inquiryId) await tx.admissionInquiry.update({ where: { id: inquiryId }, data: { status: "ADMITTED" } });
        return st;
      });
    } catch (e) {
      await removeFile(photoId);
      throw e;
    }
    await audit("admit", "Student", student.id, { admissionNo: student.admissionNo });
    done();
    redirect(`/admin/students/${student.id}`);
  });
}

export async function updateStudent(id: string, _: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission("students.manage");
    const data = studentSchema.parse(obj(form));
    if (!data.admissionNo) throw new UserError("Admission number is required.");
    const verification = z.enum(["PENDING", "VERIFIED", "ISSUE"]).parse(s(form, "verification"));
    const before = await db.student.findUniqueOrThrow({ where: { id } });
    const custom = await customValues(form);
    const photoId = await photo(form);
    await db.student.update({
      where: { id },
      data: { ...data, admissionNo: data.admissionNo, dob: toDate(data.dob), admissionDate: toDate(data.admissionDate), verification, photoId, customFields: { ...(before.customFields as object), ...custom } },
    });
    if (photoId) await removeFile(before.photoId);
    if (before.userId) await db.user.update({ where: { id: before.userId }, data: { name: data.name } });
    await audit("update", "Student", id, { before });
    done();
    return "Student updated.";
  });
}

export async function addGuardian(studentId: string, _: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission("students.manage");
    const g = guardianSchema.parse(obj(form, "g:"));
    await db.$transaction((tx) => linkGuardian(tx, studentId, g));
    await audit("link-guardian", "Student", studentId, { name: g.name });
    done();
    return "Guardian linked.";
  });
}

export async function unlinkGuardian(studentId: string, guardianId: string, _: ActionState) {
  return run(async () => {
    await requirePermission("students.manage");
    if ((await db.studentGuardian.count({ where: { studentId } })) <= 1) throw new UserError("A student needs at least one guardian. Add another first.");
    await db.studentGuardian.delete({ where: { studentId_guardianId: { studentId, guardianId } } });
    await audit("unlink-guardian", "Student", studentId, { guardianId });
    done();
    return "Guardian unlinked. They can no longer see this student.";
  });
}

export async function changeSection(studentId: string, _: ActionState, form: FormData) {
  return run(async () => {
    const user = await requirePermission("students.manage");
    const sectionId = s(form, "sectionId");
    if (!sectionId) throw new UserError("Choose a section.");
    await db.$transaction(async (tx) => {
      const st = await tx.student.findUniqueOrThrow({ where: { id: studentId } });
      if (st.status !== "ACTIVE") throw new UserError("Re-admit the student first.");
      await moveStudent(tx, studentId, "MOVED", sectionId);
      await tx.studentEvent.create({ data: { studentId, type: "Section changed", note: s(form, "note") || null, byName: user.name } });
    });
    await audit("change-section", "Student", studentId, { sectionId });
    done();
    return "Section changed. The new class list applies from tomorrow.";
  });
}

export async function changeStatus(studentId: string, _: ActionState, form: FormData) {
  return run(async () => {
    const user = await requirePermission("students.manage");
    const status = z.enum(["ACTIVE", "TRANSFERRED", "WITHDRAWN", "PASSED_OUT", "ARCHIVED"]).parse(s(form, "status"));
    const note = s(form, "note").slice(0, 500);
    if (status !== "ACTIVE" && note.length < 3) throw new UserError("Record the reason (and receiving school for transfers).");
    const student = await db.student.findUniqueOrThrow({ where: { id: studentId } });
    if (student.status === status) throw new UserError("The student already has that status.");
    await db.$transaction(async (tx) => {
      if (status === "ACTIVE") {
        const sectionId = s(form, "sectionId");
        if (!sectionId) throw new UserError("Choose the section to re-admit into.");
        await moveStudent(tx, studentId, "LEFT", sectionId);
      } else await moveStudent(tx, studentId, status === "PASSED_OUT" ? "COMPLETED" : "LEFT", null);
      await tx.student.update({ where: { id: studentId }, data: { status } });
      await tx.studentEvent.create({ data: { studentId, type: status === "ACTIVE" ? "Re-admitted" : title(status), note: note || null, byName: user.name } });
    });
    await setAccountActive(student.userId, status === "ACTIVE");
    await audit("status", "Student", studentId, { from: student.status, to: status, note });
    done();
    return "Status updated.";
  });
}

export async function runImport(_: ActionState, form: FormData) {
  return run(async () => {
    const user = await requirePermission("students.manage");
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) throw new UserError("Choose an .xlsx or .csv file.");
    const n = await importStudents(file, user.name);
    await audit("import", "Student", null, { count: n });
    done();
    return `${n} students imported.`;
  });
}
