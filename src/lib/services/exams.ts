import "server-only";
import { db } from "../db";
import { can, type CurrentUser } from "../auth";
import { Forbidden, UserError } from "../errors";
import { positions, summarise } from "../grades";

export async function assertCanEnterMarks(user: CurrentUser, paperId: string) {
  const paper = await db.examPaper.findUnique({
    where: { id: paperId },
    include: { exam: true, subject: true, section: { include: { class: true } } },
  });
  if (!paper) throw new UserError("Paper not found.");
  if (can(user, "exams.manage")) return paper;
  const assigned = user.role === "TEACHER" && user.staffId &&
    (await db.teachingAssignment.findFirst({ where: { sectionId: paper.sectionId, subjectId: paper.subjectId, staffId: user.staffId } }));
  if (!assigned) throw new Forbidden("You can only enter marks for your own subjects.");
  if (paper.exam.published) throw new Forbidden("Results are published. Ask the office to make corrections.");
  return paper;
}

export async function saveMarks(user: CurrentUser, paperId: string, entries: { enrollmentId: string; obtained: number | null; absent: boolean }[]) {
  const paper = await assertCanEnterMarks(user, paperId);
  const ids = new Set((await db.enrollment.findMany({ where: { sectionId: paper.sectionId }, select: { id: true } })).map((e) => e.id));
  const ops = entries.map((x) => {
    if (!ids.has(x.enrollmentId)) throw new Forbidden("A student is not in this section.");
    const key = { paperId_enrollmentId: { paperId, enrollmentId: x.enrollmentId } };
    if (x.obtained === null && !x.absent) return db.mark.deleteMany({ where: { paperId, enrollmentId: x.enrollmentId } });
    const obtained = x.absent ? 0 : x.obtained!;
    if (!(obtained >= 0 && obtained <= paper.maxMarks)) throw new UserError(`Marks must be between 0 and ${paper.maxMarks}.`);
    const data = { obtained, absent: x.absent, updatedBy: user.name };
    return db.mark.upsert({ where: key, create: { paperId, enrollmentId: x.enrollmentId, ...data }, update: data });
  });
  await db.$transaction(ops);
  return paper;
}

/** Ranked results for every student of one section in one exam. */
export async function sectionResults(examId: string, sectionId: string) {
  const exam = await db.exam.findUnique({ where: { id: examId }, include: { gradeScale: { include: { bands: true } }, session: true, type: true } });
  if (!exam) return null;
  const papers = await db.examPaper.findMany({ where: { examId, sectionId }, include: { subject: true, marks: true }, orderBy: { subject: { name: "asc" } } });
  const enrollments = await db.enrollment.findMany({
    where: { sectionId, OR: [{ status: { not: "MOVED" } }, { marks: { some: { paper: { examId } } } }], AND: [{ OR: [{ status: { not: "LEFT" } }, { marks: { some: { paper: { examId } } } }] }] },
    include: { student: true },
    orderBy: [{ rollNo: "asc" }, { student: { name: "asc" } }],
  });
  const rows = enrollments.map((e) => {
    const subjects = papers.map((p) => {
      const m = p.marks.find((x) => x.enrollmentId === e.id);
      return { subject: p.subject.name, max: p.maxMarks, pass: p.passMarks, obtained: m ? m.obtained : null, absent: m?.absent ?? false };
    });
    return { enrollment: e, subjects, ...summarise(subjects, exam.gradeScale.bands) };
  });
  const rank = positions(rows);
  return { exam, papers, rows: rows.map((r, i) => ({ ...r, position: rank[i] })) };
}
