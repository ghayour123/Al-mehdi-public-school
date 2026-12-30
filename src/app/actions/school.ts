"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requirePermission, requireUser } from "@/lib/auth";
import { run, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { UserError } from "@/lib/errors";
import { removeFile, saveUpload } from "@/lib/files";
import { saveMarks, assertCanEnterMarks } from "@/lib/services/exams";
import { saveStaffAttendance, saveStudentAttendance, STATUSES } from "@/lib/services/attendance";
import { createPortalAccount, resetToTemporary } from "@/lib/services/accounts";
import { moveStudent } from "@/lib/services/students";
import { isYmd, toDate } from "@/lib/utils";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const done = () => { revalidatePath("/", "layout"); };
const whole = (v: string, label: string, min = 0, max = 100000) => {
  const n = Number(v);
  if (v === "" || !Number.isInteger(n) || n < min || n > max) throw new UserError(`${label} must be a whole number from ${min} to ${max}.`);
  return n;
};

/* ---------- Attendance ---------- */
const entriesFrom = (form: FormData) =>
  [...form.entries()].filter(([k]) => k.startsWith("st:")).map(([k, v]) => ({ id: k.slice(3), status: z.enum(STATUSES as [string, ...string[]]).parse(v) as (typeof STATUSES)[number] }));

export async function markStudents(sectionId: string, date: string, _: ActionState, form: FormData) {
  return run(async () => {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "TEACHER"]);
    const r = await saveStudentAttendance(user, sectionId, date, entriesFrom(form), s(form, "reason"));
    if (r.saved) await audit("attendance", "Section", sectionId, { date, ...r });
    done();
    return r.saved ? `Attendance saved (${r.saved} changed).` : "No changes to save.";
  });
}

export async function markStaff(date: string, _: ActionState, form: FormData) {
  return run(async () => {
    const user = await requirePermission("attendance.manage");
    const r = await saveStaffAttendance(user, date, entriesFrom(form), s(form, "reason"));
    if (r.saved) await audit("attendance", "Staff", null, { date, ...r });
    done();
    return r.saved ? `Attendance saved (${r.saved} changed).` : "No changes to save.";
  });
}

/* ---------- Examinations ---------- */
export async function enterMarks(paperId: string, _: ActionState, form: FormData) {
  return run(async () => {
    const user = await requireUser(["SUPER_ADMIN", "ADMIN", "TEACHER"]);
    await assertCanEnterMarks(user, paperId);
    const entries = [...form.keys()].filter((k) => k.startsWith("m:")).map((k) => {
      const id = k.slice(2), raw = s(form, k), absent = form.get(`a:${id}`) === "on";
      if (raw !== "" && !/^\d+(\.\d{1,2})?$/.test(raw)) throw new UserError("Marks must be numbers.");
      return { enrollmentId: id, obtained: raw === "" ? null : Number(raw), absent };
    });
    await saveMarks(user, paperId, entries);
    await audit("marks", "ExamPaper", paperId, { rows: entries.length });
    done();
    return "Marks saved.";
  });
}

export async function addPapers(examId: string, _: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission("exams.manage");
    const exam = await db.exam.findUniqueOrThrow({ where: { id: examId } });
    const sectionId = s(form, "sectionId"), subjectId = s(form, "subjectId"), date = s(form, "date");
    const maxMarks = whole(s(form, "maxMarks"), "Total marks", 1, 1000), passMarks = whole(s(form, "passMarks"), "Pass marks", 0, maxMarks);
    const section = await db.section.findFirst({ where: { id: sectionId, sessionId: exam.sessionId }, include: { assignments: true } });
    if (!section) throw new UserError("Choose a section from the exam's session.");
    const subjects = subjectId ? [subjectId] : section.assignments.map((a) => a.subjectId);
    if (!subjects.length) throw new UserError("No subjects are assigned to this section. Pick one subject instead.");
    const { count } = await db.examPaper.createMany({
      data: subjects.map((id) => ({ examId, sectionId, subjectId: id, maxMarks, passMarks, date: isYmd(date) ? toDate(date) : null })),
      skipDuplicates: true,
    });
    await audit("add-papers", "Exam", examId, { sectionId, count });
    done();
    return `${count} paper(s) added.`;
  });
}

export async function removePaper(paperId: string, _: ActionState) {
  return run(async () => {
    await requirePermission("exams.manage");
    if (await db.mark.count({ where: { paperId } })) throw new UserError("Marks have been entered for this paper. Clear them first.");
    await db.examPaper.delete({ where: { id: paperId } });
    await audit("delete", "ExamPaper", paperId);
    done();
    return "Paper removed.";
  });
}

export async function setPublished(examId: string, published: boolean, _: ActionState) {
  return run(async () => {
    await requirePermission("exams.manage");
    await db.exam.update({ where: { id: examId }, data: { published } });
    await audit(published ? "publish" : "unpublish", "Exam", examId);
    done();
    return published ? "Results are now visible to students and parents." : "Results hidden.";
  });
}

/* ---------- Timetable ---------- */
export async function setSlot(sectionId: string, _: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission("timetable.manage");
    const weekday = whole(s(form, "weekday"), "Day", 1, 6), periodId = s(form, "periodId");
    const subjectId = s(form, "subjectId"), staffId = s(form, "staffId");
    const section = await db.section.findUniqueOrThrow({ where: { id: sectionId } });
    const key = { sectionId_weekday_periodId: { sectionId, weekday, periodId } };
    if (!subjectId) {
      await db.timetableEntry.deleteMany({ where: { sectionId, weekday, periodId } });
      done();
      return "Period cleared.";
    }
    if (!staffId) throw new UserError("Choose a teacher.");
    const period = await db.period.findUniqueOrThrow({ where: { id: periodId } });
    if (period.isBreak) throw new UserError("That period is a break.");
    const clash = await db.timetableEntry.findFirst({
      where: { sessionId: section.sessionId, staffId, weekday, periodId, sectionId: { not: sectionId } },
      include: { section: { include: { class: true } }, staff: true },
    });
    if (clash) throw new UserError(`${clash.staff.name} already teaches ${clash.section.class.name} ${clash.section.name} at that time.`);
    const data = { subjectId, staffId };
    await db.timetableEntry.upsert({ where: key, create: { sectionId, sessionId: section.sessionId, weekday, periodId, ...data }, update: data });
    await audit("timetable", "Section", sectionId, { weekday, periodId, ...data });
    done();
    return "Timetable updated.";
  });
}

/* ---------- Inventory ---------- */
export async function moveStock(itemId: string, _: ActionState, form: FormData) {
  return run(async () => {
    const user = await requirePermission("inventory.manage");
    const type = z.enum(["IN", "OUT", "DISTRIBUTE", "RETURN", "ADJUST"]).parse(s(form, "type"));
    const qty = whole(s(form, "quantity"), "Quantity", type === "ADJUST" ? 0 : 1);
    const note = s(form, "note").slice(0, 300) || null;
    const admissionNo = s(form, "admissionNo").toUpperCase(), sectionId = s(form, "sectionId");
    const count = await db.$transaction(async (tx) => {
      const item = await tx.inventoryItem.findUniqueOrThrow({ where: { id: itemId } });
      let students: (string | null)[] = [null];
      if (type === "DISTRIBUTE" || type === "RETURN") {
        if (admissionNo) {
          const st = await tx.student.findUnique({ where: { admissionNo } });
          if (!st) throw new UserError("No student has that admission number.");
          students = [st.id];
        } else if (sectionId && type === "DISTRIBUTE") {
          students = (await tx.enrollment.findMany({ where: { sectionId, status: "ACTIVE" }, select: { studentId: true } })).map((e) => e.studentId);
          if (!students.length) throw new UserError("That section has no students.");
        } else throw new UserError("Enter an admission number or choose a section.");
      }
      if (type === "RETURN") {
        const held = await tx.stockMovement.aggregate({ where: { itemId, studentId: students[0] }, _sum: { change: true } });
        if (qty > -(held._sum.change ?? 0)) throw new UserError("The student does not hold that many.");
      }
      const each = type === "IN" || type === "RETURN" ? qty : type === "ADJUST" ? qty - item.quantity : -qty;
      const total = each * students.length;
      const ok = await tx.inventoryItem.updateMany({ where: { id: itemId, quantity: { gte: Math.max(0, -total) } }, data: { quantity: { increment: total } } });
      if (!ok.count) throw new UserError(`Not enough stock. ${item.quantity} ${item.unit} available.`);
      await tx.stockMovement.createMany({ data: students.map((studentId) => ({ itemId, type, change: each, studentId, note, byName: user.name })) });
      return students.length;
    });
    await audit("stock", "InventoryItem", itemId, { type, qty, students: count });
    done();
    return type === "DISTRIBUTE" && count > 1 ? `Distributed to ${count} students.` : "Stock updated.";
  });
}

/* ---------- Staff ---------- */
export async function addAssignment(staffId: string, _: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission("staff.manage");
    const sectionId = s(form, "sectionId"), subjectId = s(form, "subjectId");
    if (!sectionId || !subjectId) throw new UserError("Choose a section and subject.");
    if (!(await db.staff.findFirst({ where: { id: staffId, type: "TEACHER", active: true } }))) throw new UserError("Only active teachers can be assigned.");
    await db.teachingAssignment.upsert({ where: { sectionId_subjectId: { sectionId, subjectId } }, create: { sectionId, subjectId, staffId }, update: { staffId } });
    await audit("assign", "Staff", staffId, { sectionId, subjectId });
    done();
    return "Assignment saved.";
  });
}

export async function removeAssignment(id: string, _: ActionState) {
  return run(async () => {
    await requirePermission("staff.manage");
    await db.teachingAssignment.delete({ where: { id } });
    await audit("unassign", "TeachingAssignment", id);
    done();
    return "Assignment removed.";
  });
}

export async function createLogin(kind: "student" | "guardian" | "staff", id: string, _: ActionState): Promise<ActionState> {
  return run(async () => {
    await requirePermission(kind === "staff" ? "staff.manage" : "students.manage");
    const r = await createPortalAccount(kind, id);
    return { message: "Login created. Copy these details now; the password is shown only once.", detail: `Username: ${r.username}\nTemporary password: ${r.password}` };
  });
}

export async function resetLogin(kind: "student" | "guardian" | "staff", userId: string, _: ActionState): Promise<ActionState> {
  return run(async () => {
    await requirePermission(kind === "staff" ? "staff.manage" : "students.manage");
    const r = await resetToTemporary(userId, [kind === "staff" ? "TEACHER" : kind === "student" ? "STUDENT" : "PARENT"]);
    return { message: "Password reset. Shown only once.", detail: `Username: ${r.username}\nTemporary password: ${r.password}` };
  });
}

/* ---------- Documents ---------- */
export async function uploadDocument(kind: "student" | "staff", id: string, _: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission(kind === "staff" ? "staff.manage" : "students.manage");
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) throw new UserError("Choose a file.");
    const saved = await saveUpload(file, { category: s(form, "category").slice(0, 60) || "Other", ...(kind === "staff" ? { staffId: id } : { studentId: id }) });
    await audit("upload", "StoredFile", saved.id, { kind, owner: id });
    done();
    return "Document uploaded.";
  });
}

export async function deleteDocument(kind: "student" | "staff", fileId: string, _: ActionState) {
  return run(async () => {
    await requirePermission(kind === "staff" ? "staff.manage" : "students.manage");
    const f = await db.storedFile.findFirstOrThrow({ where: { id: fileId, ...(kind === "staff" ? { staffId: { not: null } } : { studentId: { not: null } }) } });
    await removeFile(f.id);
    await audit("delete", "StoredFile", f.id, { name: f.originalName });
    done();
    return "Document deleted.";
  });
}

/* ---------- Promotion ---------- */
export async function promote(sourceId: string, _: ActionState, form: FormData) {
  const res = await run(async () => {
    await requirePermission("students.manage");
    const target = s(form, "targetId"), outcome = z.enum(["PROMOTED", "RETAINED", "COMPLETED"]).parse(s(form, "outcome"));
    const ids = form.getAll("student").map(String);
    if (!ids.length) throw new UserError("Select at least one student.");
    if (outcome !== "COMPLETED" && !target) throw new UserError("Choose the target section.");
    const source = await db.section.findUniqueOrThrow({ where: { id: sourceId } });
    if (target) {
      const t = await db.section.findUniqueOrThrow({ where: { id: target } });
      if (t.sessionId === source.sessionId) throw new UserError("Promotion goes to a different academic session. To change section, use the student's profile.");
    }
    await db.$transaction(async (tx) => {
      for (const id of ids) {
        if (!(await tx.enrollment.findFirst({ where: { studentId: id, sectionId: sourceId, status: "ACTIVE" } }))) throw new UserError("The list changed. Reload and try again.");
        await moveStudent(tx, id, outcome, outcome === "COMPLETED" ? null : target);
        if (outcome === "COMPLETED") await tx.student.update({ where: { id }, data: { status: "PASSED_OUT" } });
        await tx.studentEvent.create({ data: { studentId: id, type: outcome === "COMPLETED" ? "Passed out" : outcome === "RETAINED" ? "Retained" : "Promoted", byName: "Promotion" } });
      }
    });
    await audit("promotion", "Section", sourceId, { target, outcome, students: ids.length });
    done();
    return `${ids.length} student(s) processed.`;
  });
  return res;
}

export async function copySections(_: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission("classes.manage");
    const from = s(form, "from"), to = s(form, "to");
    if (!from || !to || from === to) throw new UserError("Choose two different sessions.");
    const sections = await db.section.findMany({ where: { sessionId: from }, include: { assignments: true } });
    let n = 0;
    for (const sec of sections) {
      if (await db.section.findFirst({ where: { sessionId: to, classId: sec.classId, name: sec.name } })) continue;
      await db.section.create({
        data: { sessionId: to, classId: sec.classId, name: sec.name, capacity: sec.capacity, classTeacherId: sec.classTeacherId, assignments: { create: sec.assignments.map((a) => ({ subjectId: a.subjectId, staffId: a.staffId })) } },
      });
      n++;
    }
    await audit("copy-sections", "AcademicSession", to, { from, created: n });
    done();
    return `${n} section(s) created with their teachers.`;
  });
}

