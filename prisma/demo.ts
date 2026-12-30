/**
 * FICTIONAL demonstration data for trying the system and for automated tests.
 * Refuses to run unless the database name ends in _demo or _test, so it cannot mix with real records.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/password";

const url = process.env.DATABASE_URL ?? "";
if (!/_(demo|test)$/.test(url.split("?")[0])) {
  console.error("Refusing: DATABASE_URL must point to a database whose name ends in _demo or _test.");
  process.exit(1);
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
export const DEMO_PASSWORD = "Demo-pass-2026";
const d = (s: string) => new Date(`${s}T00:00:00Z`);

async function main() {
  if (await db.academicSession.count()) throw new Error("This database already has data.");
  await db.contentBlock.create({ data: { key: "demo", value: {} } });
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const user = (username: string, name: string, role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT" | "SUPER_ADMIN") =>
    db.user.upsert({ where: { username }, update: { passwordHash, mustChangePassword: false }, create: { username, name, role, passwordHash, mustChangePassword: false } });

  await user("superadmin", "Demo Super Admin", "SUPER_ADMIN");
  await user("office", "Demo School Admin", "ADMIN");

  const now = new Date();
  const startYear = now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const session = await db.academicSession.create({ data: { name: `${startYear}-${String(startYear + 1).slice(2)}`, startDate: d(`${startYear}-04-01`), endDate: d(`${startYear + 1}-03-31`), isCurrent: true } });
  const classes = [];
  for (let i = 1; i <= 5; i++) classes.push(await db.schoolClass.create({ data: { name: `Class ${i}`, sortOrder: i } }));
  const subjects = [];
  for (const [name, code] of [["English", "ENG"], ["Urdu", "URD"], ["Mathematics", "MATH"], ["General Science", "SCI"], ["Islamiyat", "ISL"]]) subjects.push(await db.subject.create({ data: { name, code } }));

  const teachers: { id: string }[] = [];
  for (const [i, name] of ["Demo Teacher Ayesha", "Demo Teacher Bilal", "Demo Teacher Sana"].entries()) {
    const u = await user(`teacher${i + 1}`, name, "TEACHER");
    teachers.push(await db.staff.create({ data: { userId: u.id, employeeNo: `T-00${i + 1}`, name, type: "TEACHER", gender: i === 1 ? "MALE" : "FEMALE", designation: "Teacher", showOnWebsite: true, joiningDate: d("2022-04-01") } }));
  }
  await db.staff.create({ data: { employeeNo: "S-001", name: "Demo Caretaker", type: "NON_TEACHING", gender: "MALE", designation: "Caretaker" } });

  const sections = [];
  for (const [i, c] of classes.entries()) {
    sections.push(await db.section.create({
      data: {
        name: "A", classId: c.id, sessionId: session.id, classTeacherId: teachers[i % 3].id,
        assignments: { create: subjects.map((s, j) => ({ subjectId: s.id, staffId: teachers[(i + j) % 3].id })) },
      },
    }));
  }

  const first = ["Ali", "Fatima", "Hamza", "Zainab", "Usman", "Maryam", "Hassan", "Hira"];
  let n = 0;
  const parent = await user("parent1", "Demo Parent Akram", "PARENT");
  const shared = await db.guardian.create({ data: { userId: parent.id, name: "Demo Parent Akram", phone: "03000000001" } });
  for (const [i, section] of sections.entries()) {
    for (let k = 0; k < 6; k++) {
      n++;
      const su = n === 1 ? await user("student1", "Demo Student Ali 1", "STUDENT") : null;
      const student = await db.student.create({
        data: {
          userId: su?.id, admissionNo: `AM-${startYear}-${String(n).padStart(4, "0")}`, name: `Demo Student ${first[(n - 1) % 8]} ${n}`, fatherName: `Demo Father ${n}`,
          gender: (n - 1) % 2 ? "FEMALE" : "MALE", dob: d(`${2020 - i}-05-10`), admissionDate: d(`${startYear}-04-01`),
          enrollments: { create: { sectionId: section.id, sessionId: session.id, rollNo: String(k + 1), startDate: d(`${startYear}-04-01`) } },
          events: { create: { type: "Admitted", byName: "Demo data", date: d(`${startYear}-04-01`) } },
        },
      });
      const guardian = n === 1 || n === 7 ? shared : await db.guardian.create({ data: { name: `Demo Guardian ${n}`, phone: `0300${String(1000000 + n)}` } });
      await db.studentGuardian.create({ data: { studentId: student.id, guardianId: guardian.id, relation: "Father", isPrimary: true } });
    }
  }

  const enrollments = await db.enrollment.findMany({ orderBy: { student: { admissionNo: "asc" } } });
  const days: Date[] = [];
  for (let back = 1; days.length < 10; back++) {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - back));
    if (day.getUTCDay() !== 0 && day >= session.startDate) days.push(day);
  }
  await db.studentAttendance.createMany({ data: days.flatMap((date, di) => enrollments.map((e, ei) => ({ enrollmentId: e.id, date, status: (ei + di) % 11 === 0 ? ("ABSENT" as const) : (ei + di) % 17 === 0 ? ("LEAVE" as const) : ("PRESENT" as const), markedBy: "Demo data" }))) });

  const scale = await db.gradeScale.findFirstOrThrow({ where: { isDefault: true } });
  const type = await db.examType.findFirstOrThrow();
  const exam = await db.exam.create({ data: { name: "Demo Test", typeId: type.id, sessionId: session.id, gradeScaleId: scale.id, startDate: days[9], endDate: days[5], published: true } });
  for (const [i, section] of sections.entries()) {
    for (const [j, subject] of subjects.entries()) {
      const paper = await db.examPaper.create({ data: { examId: exam.id, sectionId: section.id, subjectId: subject.id, maxMarks: 50, passMarks: 20 } });
      await db.mark.createMany({ data: enrollments.filter((e) => e.sectionId === section.id).map((e, k) => ({ paperId: paper.id, enrollmentId: e.id, obtained: 22 + ((k * 7 + j * 3 + i) % 28), updatedBy: "Demo data" })) });
    }
  }

  const periods = [["Period 1", "08:00", "08:40", false], ["Period 2", "08:40", "09:20", false], ["Break", "09:20", "09:45", true], ["Period 3", "09:45", "10:25", false]] as const;
  const made = [];
  for (const [i, [name, startTime, endTime, isBreak]] of periods.entries()) made.push(await db.period.create({ data: { name, startTime, endTime, isBreak, sortOrder: i + 1 } }));
  // One class per teacher at a time: sections 0-2 use different teachers in every slot.
  for (let si = 0; si < 3; si++)
    for (let weekday = 1; weekday <= 6; weekday++)
      for (const [pi, p] of made.filter((x) => !x.isBreak).entries())
        await db.timetableEntry.create({ data: { sessionId: session.id, sectionId: sections[si].id, weekday, periodId: p.id, subjectId: subjects[pi].id, staffId: teachers[(si + pi) % 3].id } });

  const cat = await db.inventoryCategory.findFirstOrThrow({ where: { name: "Textbooks" } });
  await db.inventoryItem.create({ data: { name: "Demo English Book (Class 1)", categoryId: cat.id, isBook: true, classId: classes[0].id, quantity: 40, movements: { create: { type: "IN", change: 40, byName: "Demo data" } } } });
  await db.inventoryItem.create({ data: { name: "Demo Chalk Box", categoryId: cat.id, quantity: 2, lowStock: 5, movements: { create: { type: "IN", change: 2, byName: "Demo data" } } } });
  await db.announcement.create({ data: { title: "Demo: parent meeting", body: "This is a demonstration announcement.", audience: "ALL" } });
  await db.announcement.create({ data: { title: "Demo: staff meeting", body: "Visible to teachers only.", audience: "TEACHERS" } });
  await db.event.create({ data: { title: "Demo sports day", description: "A demonstration event.", startAt: new Date(Date.now() + 14 * 86_400_000) } });
  console.log(`Demo data ready. Sign in with superadmin, office, teacher1, student1 or parent1 — password ${DEMO_PASSWORD}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
