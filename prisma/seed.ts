/** Base setup, safe to run repeatedly and in production. It creates no people except the first Super Admin. */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword, passwordProblem } from "../src/lib/password";
import { ADMIN_DEFAULTS } from "../src/lib/permissions";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  if (!(await db.user.findFirst({ where: { role: "SUPER_ADMIN" } }))) {
    const username = (process.env.SUPER_ADMIN_USERNAME || "superadmin").toLowerCase();
    const password = process.env.SUPER_ADMIN_PASSWORD ?? "";
    const problem = passwordProblem(password);
    if (problem) throw new Error(`SUPER_ADMIN_PASSWORD: ${problem}`);
    await db.user.create({ data: { username, name: "Super Admin", role: "SUPER_ADMIN", passwordHash: await hashPassword(password), mustChangePassword: true } });
    console.log(`Created Super Admin "${username}". The password is SUPER_ADMIN_PASSWORD; it must be changed at first sign-in.`);
  }
  if (!(await db.rolePermission.count())) await db.rolePermission.createMany({ data: ADMIN_DEFAULTS.map((permission) => ({ role: "ADMIN" as const, permission })) });
  if (!(await db.gradeScale.count())) {
    const bands: [string, number, string][] = [["A+", 90, "Outstanding"], ["A", 80, "Excellent"], ["B", 70, "Very good"], ["C", 60, "Good"], ["D", 50, "Fair"], ["E", 40, "Needs improvement"], ["F", 0, "Not passed"]];
    await db.gradeScale.create({ data: { name: "Default (edit as needed)", isDefault: true, bands: { create: bands.map(([grade, minPercent, remark]) => ({ grade, minPercent, remark })) } } });
  }
  if (!(await db.examType.count())) await db.examType.createMany({ data: ["Monthly test", "Mid-term", "Final term"].map((name) => ({ name })) });
  if (!(await db.inventoryCategory.count())) await db.inventoryCategory.createMany({ data: ["Textbooks", "Library books", "Stationery", "Furniture & equipment"].map((name) => ({ name })) });
  if (!(await db.galleryCategory.count())) await db.galleryCategory.createMany({ data: ["Campus", "Events", "Activities"].map((name) => ({ name })) });
  if (!(await db.facilityRecord.count()))
    await db.facilityRecord.createMany({
      data: [
        { name: "Classrooms", description: "Spaces for daily lessons." },
        { name: "Library and books", description: "Books to support study, provided free of cost." },
        { name: "Learning resources", description: "Teaching and learning materials for class work." },
      ],
    });
  console.log("Base setup complete.");
}

main().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => db.$disconnect());
