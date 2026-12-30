import { db } from "@/lib/db";
import { Field, Select } from "./ui";
import { ymd } from "@/lib/utils";
import type { Student } from "@/generated/prisma/client";

export async function StudentFields({ student, prefill = {} }: { student?: Student; prefill?: Record<string, string> }) {
  const custom = await db.customField.findMany({ where: { active: true }, orderBy: { label: "asc" } });
  const values = (student?.customFields ?? {}) as Record<string, string>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Full name" name="name" defaultValue={student?.name ?? prefill.name} required />
      <Field label="Father's name" name="fatherName" defaultValue={student?.fatherName ?? prefill.fatherName} required />
      <Select name="gender" label="Gender *" required all="— Select —" defaultValue={student?.gender} options={[{ value: "MALE", label: "Male" }, { value: "FEMALE", label: "Female" }]} />
      <Field label="Date of birth" name="dob" type="date" defaultValue={ymd(student?.dob) || prefill.dob} required />
      <Field label="B-Form number" name="bForm" defaultValue={student?.bForm ?? ""} placeholder="13 digits" />
      <Field label="Admission date" name="admissionDate" type="date" defaultValue={ymd(student?.admissionDate) || prefill.admissionDate} required />
      <Field label="Admission number" name="admissionNo" defaultValue={student?.admissionNo} hint={student ? undefined : "Leave empty to generate"} required={!!student} />
      <Field label="Address" name="address" defaultValue={student?.address ?? ""} />
      <Field label="Emergency contact name" name="emergencyName" defaultValue={student?.emergencyName ?? ""} />
      <Field label="Emergency phone" name="emergencyPhone" defaultValue={student?.emergencyPhone ?? prefill.phone} />
      <Field label="Previous school" name="previousSchool" defaultValue={student?.previousSchool ?? ""} />
      <Field label="Previous class / results" name="previousRecord" defaultValue={student?.previousRecord ?? ""} />
      <Field label="Office notes" name="notes" defaultValue={student?.notes ?? ""} />
      <Field label="Photograph" name="photo" type="file" accept="image/jpeg,image/png,image/webp" />
      {custom.map((f) => f.type === "select" ? (
        <Select key={f.key} name={`cf:${f.key}`} label={f.label} required={f.required} all="—" defaultValue={values[f.key]} options={(f.options ?? "").split(",").map((o) => ({ value: o.trim(), label: o.trim() }))} />
      ) : (
        <Field key={f.key} label={f.label} name={`cf:${f.key}`} type={f.type} required={f.required} defaultValue={values[f.key]} />
      ))}
    </div>
  );
}

export function GuardianFields({ prefill = {} }: { prefill?: Record<string, string> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Guardian name" name="g:name" defaultValue={prefill.guardian} required />
      <Field label="Relation" name="g:relation" defaultValue="Father" required />
      <Field label="Phone" name="g:phone" defaultValue={prefill.phone} required />
      <Field label="CNIC" name="g:cnic" placeholder="13 digits" hint="Matching CNIC links siblings to one parent" />
      <Field label="Occupation" name="g:occupation" />
    </div>
  );
}
