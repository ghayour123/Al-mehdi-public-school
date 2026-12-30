/** One definition per report; the screen, Excel and PDF outputs all use it. */
import "server-only";
import { db } from "../db";
import { UserError } from "../errors";
import { STUDENT_COLUMNS } from "../report-columns";
import { fmtDate, pct, title, ymd } from "../utils";
import { monthRange, tally } from "./attendance";
import { sectionResults } from "./exams";

export const REPORTS = {
  enrollment: "Student enrolment register", distribution: "Class-wise distribution", attendance: "Monthly attendance",
  staff: "Teacher and staff records", results: "Examination results", performance: "Student performance",
  books: "Book distribution", inventory: "Inventory stock", sessions: "Academic sessions", template: "PEF / custom template",
} as const;
export type ReportType = keyof typeof REPORTS;
export type Report = { title: string; columns: string[]; rows: (string | number)[][] };
export type ReportParams = { section?: string; month?: string; exam?: string; templateId?: string };

const activeSections = () => db.section.findMany({
  where: { session: { isCurrent: true } }, orderBy: [{ class: { sortOrder: "asc" } }, { name: "asc" }],
  include: { class: true, classTeacher: true, enrollments: { where: { status: "ACTIVE" }, include: { student: true } } },
});

async function studentRows(columns: string[], where: { section?: string; classId?: string | null }) {
  const enrollmentFilter = { status: "ACTIVE" as const, ...(where.section && { sectionId: where.section }), ...(where.classId && { section: { classId: where.classId } }) };
  const students = await db.student.findMany({
    where: { status: "ACTIVE", ...((where.section || where.classId) && { enrollments: { some: enrollmentFilter } }) },
    include: { guardians: { include: { guardian: true }, orderBy: { isPrimary: "desc" } }, enrollments: { where: { status: "ACTIVE" }, include: { section: { include: { class: true } } } } },
    orderBy: { admissionNo: "asc" },
  });
  const custom = await db.customField.findMany();
  const labels = columns.map((c) => (c.startsWith("custom:") ? (custom.find((f) => `custom:${f.key}` === c)?.label ?? c) : STUDENT_COLUMNS[c as keyof typeof STUDENT_COLUMNS] ?? c));
  const rows = students.map((s) => {
    const e = s.enrollments[0], g = s.guardians[0]?.guardian;
    const v: Record<string, string> = {
      admissionNo: s.admissionNo, name: s.name, fatherName: s.fatherName, gender: title(s.gender), dob: ymd(s.dob), bForm: s.bForm ?? "",
      class: e?.section.class.name ?? "", section: e?.section.name ?? "", rollNo: e?.rollNo ?? "", admissionDate: ymd(s.admissionDate),
      guardian: g?.name ?? "", guardianCnic: g?.cnic ?? "", guardianPhone: g?.phone ?? "", address: s.address ?? "", status: title(s.status), verification: title(s.verification),
    };
    return columns.map((c) => (c.startsWith("custom:") ? ((s.customFields as Record<string, string>)[c.slice(7)] ?? "") : (v[c] ?? "")));
  });
  return { columns: labels, rows };
}

export async function buildReport(type: string, p: ReportParams): Promise<Report> {
  if (!Object.hasOwn(REPORTS, type)) throw new UserError("Unknown report.");
  const name = REPORTS[type as ReportType];
  switch (type as ReportType) {
    case "enrollment":
      return { title: name, ...(await studentRows(["admissionNo", "name", "fatherName", "gender", "dob", "bForm", "class", "section", "admissionDate", "guardianPhone", "verification"], { section: p.section })) };
    case "distribution": {
      const rows = (await activeSections()).map((s) => {
        const boys = s.enrollments.filter((e) => e.student.gender === "MALE").length;
        return [s.class.name, s.name, s.classTeacher?.name ?? "", boys, s.enrollments.length - boys, s.enrollments.length];
      });
      const sum = (i: number) => rows.reduce((n, r) => n + Number(r[i]), 0);
      if (rows.length) rows.push(["Total", "", "", sum(3), sum(4), sum(5)]);
      return { title: name, columns: ["Class", "Section", "Class teacher", "Boys", "Girls", "Total"], rows };
    }
    case "attendance": {
      const m = monthRange(p.month ?? "");
      const enrollments = await db.enrollment.findMany({
        where: { session: { isCurrent: true }, ...(p.section && { sectionId: p.section }), attendance: { some: { date: { gte: m.start, lt: m.end } } } },
        include: { student: true, section: { include: { class: true } }, attendance: { where: { date: { gte: m.start, lt: m.end } } } },
        orderBy: [{ section: { class: { sortOrder: "asc" } } }, { student: { name: "asc" } }],
      });
      return {
        title: `${name} — ${m.month}`, columns: ["Admission No", "Student", "Class", "Present", "Late", "Absent", "Leave", "Days", "Attendance %"],
        rows: enrollments.map((e) => { const t = tally(e.attendance); return [e.student.admissionNo, e.student.name, `${e.section.class.name} ${e.section.name}`, t.PRESENT, t.LATE, t.ABSENT, t.LEAVE, t.total, t.percent]; }),
      };
    }
    case "staff": {
      const staff = await db.staff.findMany({ include: { assignments: { where: { section: { session: { isCurrent: true } } }, include: { subject: true } }, timetable: { where: { session: { isCurrent: true } } }, attendance: true }, orderBy: [{ type: "asc" }, { name: "asc" }] });
      return {
        title: name, columns: ["Employee No", "Name", "Type", "Designation", "Qualification", "Phone", "Joined", "Status", "Subjects", "Periods/week", "Attendance %"],
        rows: staff.map((s) => [s.employeeNo, s.name, title(s.type), s.designation, s.qualification ?? "", s.phone ?? "", ymd(s.joiningDate), s.active ? "Active" : "Inactive", [...new Set(s.assignments.map((a) => a.subject.name))].join(", "), s.timetable.length, s.attendance.length ? tally(s.attendance).percent : ""]),
      };
    }
    case "results": {
      if (!p.exam || !p.section) return { title: name, columns: [], rows: [] };
      const res = await sectionResults(p.exam, p.section);
      if (!res) return { title: name, columns: [], rows: [] };
      return {
        title: `${res.exam.name} results`, columns: ["Position", "Admission No", "Student", ...res.papers.map((x) => x.subject.name), "Obtained", "Total", "%", "Grade", "Result"],
        rows: res.rows.map((r) => [r.position ?? "", r.enrollment.student.admissionNo, r.enrollment.student.name, ...r.subjects.map((s) => (s.absent ? "Abs" : (s.obtained ?? ""))), r.obtained, r.max, r.percent, r.grade, !r.complete ? "Incomplete" : r.passed ? "Pass" : "Fail"]),
      };
    }
    case "performance": {
      if (!p.exam) return { title: name, columns: [], rows: [] };
      const sections = await db.examPaper.findMany({ where: { examId: p.exam }, distinct: ["sectionId"], include: { section: { include: { class: true } } } });
      const rows: (string | number)[][] = [];
      for (const { sectionId, section } of sections) {
        const res = await sectionResults(p.exam, sectionId);
        const done = res?.rows.filter((r) => r.complete) ?? [];
        const passed = done.filter((r) => r.passed).length;
        const best = [...done].sort((a, b) => b.percent - a.percent)[0];
        rows.push([`${section.class.name} ${section.name}`, done.length, done.length ? Math.round(done.reduce((n, r) => n + r.percent, 0) / done.length) : "", passed, done.length ? pct(passed, done.length) : "", best?.enrollment.student.name ?? ""]);
      }
      return { title: name, columns: ["Class", "Results", "Average %", "Passed", "Pass rate %", "Top student"], rows };
    }
    case "books": {
      const rows = await db.stockMovement.findMany({ where: { studentId: { not: null } }, include: { item: true, student: true }, orderBy: { at: "desc" }, take: 5000 });
      return { title: name, columns: ["Date", "Admission No", "Student", "Item", "Action", "Quantity"], rows: rows.map((r) => [fmtDate(r.at), r.student!.admissionNo, r.student!.name, r.item.name, r.type === "RETURN" ? "Returned" : "Given", Math.abs(r.change)]) };
    }
    case "inventory": {
      const items = await db.inventoryItem.findMany({ include: { category: true, class: true }, orderBy: { name: "asc" } });
      return { title: name, columns: ["Item", "Category", "Class", "Quantity", "Unit", "Alert level", "Low"], rows: items.map((i) => [i.name, i.category.name, i.class?.name ?? "", i.quantity, i.unit, i.lowStock, i.quantity <= i.lowStock ? "Yes" : ""]) };
    }
    case "sessions": {
      const sessions = await db.academicSession.findMany({ include: { _count: { select: { sections: true, exams: true } }, enrollments: { distinct: ["studentId"], select: { studentId: true } } }, orderBy: { startDate: "desc" } });
      return { title: name, columns: ["Session", "Starts", "Ends", "Sections", "Students enrolled", "Examinations"], rows: sessions.map((s) => [s.name, ymd(s.startDate), ymd(s.endDate), s._count.sections, s.enrollments.length, s._count.exams]) };
    }
    case "template": {
      const t = p.templateId ? await db.reportTemplate.findUnique({ where: { id: p.templateId } }) : null;
      if (!t) return { title: name, columns: [], rows: [] };
      return { title: t.name, ...(await studentRows(t.columns, { classId: t.classId })) };
    }
  }
}
