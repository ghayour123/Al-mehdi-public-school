import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Card, EmptyState, Field, PageHeader, Select } from "@/components/ui";
import { ActionForm } from "@/components/client";
import { GuardianFields, StudentFields } from "@/components/student-fields";
import { sectionOptions } from "@/components/panels";
import { createStudent } from "@/app/actions/students";
import { str, today, ymd, type SearchParams } from "@/lib/utils";

export const metadata = { title: "New admission" };
export default async function NewStudent({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("students.manage");
  const inquiryId = str((await searchParams).inquiry) || null;
  const inquiry = inquiryId ? await db.admissionInquiry.findUnique({ where: { id: inquiryId } }) : null;
  const prefill: Record<string, string> = { admissionDate: today(), ...(inquiry && { name: inquiry.childName, dob: ymd(inquiry.dob), guardian: inquiry.guardianName, phone: inquiry.phone }) };
  const sections = await sectionOptions();
  return (
    <>
      <PageHeader title="New admission" text={inquiry ? `From inquiry ${inquiry.reference} (class sought: ${inquiry.classSought})` : "Admission is free of charge."} />
      {!sections.length ? (
        <div className="card"><EmptyState title="Set up classes first" text="Create a current academic session, classes and sections before admitting students." /></div>
      ) : (
        <ActionForm action={createStudent.bind(null, inquiry?.id ?? null)} submit="Admit student" className="grid gap-6">
          <Card title="Placement">
            <div className="grid gap-4 sm:grid-cols-3">
              <Select name="sectionId" label="Class and section *" required all="— Select —" options={sections} />
              <Field label="Roll number" name="rollNo" />
            </div>
          </Card>
          <Card title="Student"><StudentFields prefill={prefill} /></Card>
          <Card title="Guardian"><GuardianFields prefill={prefill} /></Card>
        </ActionForm>
      )}
    </>
  );
}
