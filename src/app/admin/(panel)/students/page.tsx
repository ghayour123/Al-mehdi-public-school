import Link from "next/link";
import { FileSpreadsheet, Plus, Upload } from "lucide-react";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/auth";
import { Badge, DataTable, Filters, PageHeader, PAGE_SIZE, Pagination, Select } from "@/components/ui";
import { sectionOptions } from "@/components/panels";
import { pageOf, str, title, type SearchParams } from "@/lib/utils";
import type { Prisma } from "@/generated/prisma/client";
import type { StudentStatus, VerificationStatus, Gender } from "@/generated/prisma/enums";

export const metadata = { title: "Students" };
const STATUS = ["ACTIVE", "TRANSFERRED", "WITHDRAWN", "PASSED_OUT", "ARCHIVED"];
const opts = (v: string[]) => v.map((x) => ({ value: x, label: title(x) }));

export default async function Students({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("students.view");
  const sp = await searchParams;
  const q = str(sp.q), section = str(sp.section), page = pageOf(sp.page);
  const status = str(sp.status) || "ACTIVE", gender = str(sp.gender), verification = str(sp.verification);
  const where: Prisma.StudentWhereInput = {
    ...(STATUS.includes(status) && { status: status as StudentStatus }),
    ...(["MALE", "FEMALE"].includes(gender) && { gender: gender as Gender }),
    ...(["PENDING", "VERIFIED", "ISSUE"].includes(verification) && { verification: verification as VerificationStatus }),
    ...(section && { enrollments: { some: { sectionId: section, status: "ACTIVE" } } }),
    ...(q && { OR: [
      { name: { contains: q, mode: "insensitive" } }, { admissionNo: { contains: q, mode: "insensitive" } }, { fatherName: { contains: q, mode: "insensitive" } },
      { bForm: { contains: q.replace(/-/g, "") } }, { guardians: { some: { guardian: { phone: { contains: q } } } } },
    ] }),
  };
  const [rows, total, sections] = await Promise.all([
    db.student.findMany({ where, orderBy: { name: "asc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { enrollments: { where: { status: "ACTIVE" }, include: { section: { include: { class: true } } } } } }),
    db.student.count({ where }),
    sectionOptions(),
  ]);
  return (
    <>
      <PageHeader title="Students">
        {can(user, "reports.view") && <a className="btn-secondary" href="/admin/reports/export?type=enrollment&format=xlsx"><FileSpreadsheet size={16} />Export</a>}
        {can(user, "students.manage") && <>
          <Link className="btn-secondary" href="/admin/students/import"><Upload size={16} />Import</Link>
          <Link className="btn-primary" href="/admin/students/new"><Plus size={16} />New admission</Link>
        </>}
      </PageHeader>
      <div className="card">
        <Filters q={q} searchLabel="Name, admission no, father, B-Form, phone…">
          <Select name="section" label="Class" all="All classes" defaultValue={section} options={sections} />
          <Select name="status" label="Status" defaultValue={status} options={[...opts(STATUS), { value: "ALL", label: "All" }]} />
          <Select name="gender" label="Gender" all="Any" defaultValue={gender} options={opts(["MALE", "FEMALE"])} />
          <Select name="verification" label="Verification" all="Any" defaultValue={verification} options={opts(["PENDING", "VERIFIED", "ISSUE"])} />
        </Filters>
        <DataTable rows={rows} empty="No students found" columns={[
          { label: "Admission no.", render: (s) => <span className="font-mono text-xs">{s.admissionNo}</span> },
          { label: "Name", render: (s) => <Link className="link" href={`/admin/students/${s.id}`}>{s.name}</Link> },
          { label: "Father", render: (s) => s.fatherName },
          { label: "Class", render: (s) => s.enrollments[0] ? `${s.enrollments[0].section.class.name} – ${s.enrollments[0].section.name}` : "—" },
          { label: "Verification", render: (s) => <Badge>{s.verification}</Badge> },
          { label: "Status", render: (s) => <Badge>{s.status}</Badge> },
        ]} />
        <Pagination page={page} total={total} params={sp} />
      </div>
    </>
  );
}
