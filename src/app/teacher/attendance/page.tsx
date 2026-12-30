import { requireUser } from "@/lib/auth";
import { canAccessSection, teacherSections } from "@/lib/services/scope";
import { EmptyState, Field, Filters, PageHeader, Select } from "@/components/ui";
import { StudentSheet } from "@/components/sheets";
import { isYmd, str, today, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Attendance" };
export default async function Attendance({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser(["TEACHER"]);
  const sp = await searchParams;
  const sections = await teacherSections(user.staffId ?? "-");
  const section = str(sp.section) || (sections.length === 1 ? sections[0].id : "");
  const date = isYmd(sp.date) && str(sp.date) <= today() ? str(sp.date) : today();
  return (
    <>
      <PageHeader title="Attendance" text="You can mark and correct the last 7 days." />
      <div className="card mb-6"><Filters search={false}>
        <Select name="section" label="Class" all="— Select —" defaultValue={section} options={sections.map((s) => ({ value: s.id, label: `${s.class.name} – ${s.name}` }))} />
        <Field label="Date" name="date" type="date" defaultValue={date} max={today()} />
      </Filters></div>
      {section && (await canAccessSection(user, section)) ? <StudentSheet sectionId={section} date={date} /> : <div className="card"><EmptyState title="Choose one of your classes" /></div>}
    </>
  );
}
