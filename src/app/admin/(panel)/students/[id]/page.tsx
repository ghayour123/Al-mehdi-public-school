import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/auth";
import { Badge, Card, DataTable, Field, Info, ProfileHeader, Select } from "@/components/ui";
import { ActionForm, Confirm, Modal } from "@/components/client";
import { GuardianFields, StudentFields } from "@/components/student-fields";
import { Documents, LoginCard, sectionOptions } from "@/components/panels";
import { AttendanceView, BooksView, ResultsView } from "@/components/views";
import { addGuardian, changeSection, changeStatus, unlinkGuardian, updateStudent } from "@/app/actions/students";
import { fmtDate, str, title, type SearchParams } from "@/lib/utils";

export default async function StudentProfile({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const user = await requirePermission("students.view");
  const manage = can(user, "students.manage");
  const { id } = await params;
  const tab = str((await searchParams).tab) || "profile";
  const st = await db.student.findUnique({
    where: { id },
    include: {
      user: true, documents: { orderBy: { createdAt: "desc" } }, events: { orderBy: { date: "desc" } },
      guardians: { include: { guardian: { include: { user: true, students: { include: { student: true } } } } } },
      enrollments: { include: { session: true, section: { include: { class: true } } }, orderBy: { startDate: "desc" } },
    },
  });
  if (!st) notFound();
  const current = st.enrollments.find((e) => e.status === "ACTIVE");
  const custom = await db.customField.findMany({ where: { active: true } });
  const values = st.customFields as Record<string, string>;
  const tabs = ["profile", "attendance", "results", "books", ...(manage ? ["edit"] : [])];
  return (
    <>
      <ProfileHeader name={st.name} photoId={st.photoId} text={`${st.admissionNo} · ${current ? `${current.section.class.name} – ${current.section.name}` : "Not enrolled"}`}>
        <Badge>{st.status}</Badge>
        <Link href="/admin/students" className="btn-secondary">All students</Link>
      </ProfileHeader>
      <nav className="no-print mb-6 flex gap-1 overflow-x-auto border-b border-line" aria-label="Student sections">
        {tabs.map((t) => <Link key={t} href={`?tab=${t}`} className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-semibold ${tab === t ? "border-brand text-brand" : "border-transparent text-muted"}`}>{title(t)}</Link>)}
      </nav>

      {tab === "attendance" && <AttendanceView studentId={id} month={str((await searchParams).month)} />}
      {tab === "results" && <ResultsView studentId={id} includeDrafts={can(user, "exams.manage")} />}
      {tab === "books" && <BooksView studentId={id} />}
      {tab === "edit" && manage && (
        <Card title="Edit student">
          <ActionForm action={updateStudent.bind(null, id)} submit="Save changes" className="grid gap-4">
            <StudentFields student={st} />
            <div className="max-w-xs"><Select name="verification" label="Verification status" defaultValue={st.verification} options={["PENDING", "VERIFIED", "ISSUE"].map((v) => ({ value: v, label: title(v) }))} /></div>
          </ActionForm>
        </Card>
      )}

      {tab === "profile" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="Personal details" className="lg:col-span-2">
              <Info items={[
                    ["Father's name", st.fatherName], ["Gender", title(st.gender)], ["Date of birth", fmtDate(st.dob)], ["B-Form", st.bForm],
                    ["Admission date", fmtDate(st.admissionDate)], ["Verification", <Badge key="v">{st.verification}</Badge>], ["Address", st.address],
                    ["Emergency contact", [st.emergencyName, st.emergencyPhone].filter(Boolean).join(" · ")], ["Previous school", st.previousSchool],
                    ["Previous record", st.previousRecord], ["Notes", st.notes], ...custom.map((f) => [f.label, values[f.key]] as [string, string]),
                  ]} />
            </Card>
            <div className="space-y-6">
              <Card title="Student portal login">{manage ? <LoginCard kind="student" id={id} user={st.user} /> : <p className="text-sm">{st.user?.username ?? "No login"}</p>}</Card>
              {manage && (
                <Card title="Actions">
                  <div className="flex flex-wrap gap-2">
                    {st.status === "ACTIVE" && (
                      <Modal label="Change section" title="Change class or section" className="btn-secondary btn-sm">
                        <ActionForm action={changeSection.bind(null, id)} reset className="grid gap-3">
                          <Select name="sectionId" label="New section" required all="— Select —" options={await sectionOptions()} />
                          <Field label="Reason" name="note" />
                        </ActionForm>
                      </Modal>
                    )}
                    <Modal label="Transfer / withdraw / status" title="Change enrollment status" className="btn-secondary btn-sm">
                      <ActionForm action={changeStatus.bind(null, id)} reset className="grid gap-3" confirm="Change this student's status?">
                        <Select key={st.status} name="status" label="New status" required defaultValue={st.status === "ACTIVE" ? "TRANSFERRED" : "ACTIVE"} options={["ACTIVE", "TRANSFERRED", "WITHDRAWN", "PASSED_OUT", "ARCHIVED"].map((v) => ({ value: v, label: title(v) }))} />
                        {st.status !== "ACTIVE" && <Select name="sectionId" label="Section (if re-admitting)" all="—" options={await sectionOptions()} />}
                        <Field label="Reason / receiving school" name="note" />
                      </ActionForm>
                    </Modal>
                  </div>
                </Card>
              )}
            </div>
          </div>

          <Card title="Guardians" action={manage && (
            <Modal label="Add guardian" title="Add guardian" className="btn-secondary btn-sm">
              <ActionForm action={addGuardian.bind(null, id)} reset className="grid gap-4"><GuardianFields /></ActionForm>
            </Modal>
          )}>
            <ul className="grid gap-4 md:grid-cols-2">
              {st.guardians.map(({ guardian: g, relation, isPrimary }) => (
                <li key={g.id} className="rounded-xl border border-line p-4">
                  <p className="font-semibold">{g.name} <span className="text-xs font-normal text-muted">{relation}{isPrimary ? " · primary" : ""}</span></p>
                  <p className="text-sm">{g.phone}{g.cnic ? ` · CNIC ${g.cnic}` : ""}</p>
                  {g.students.length > 1 && <p className="mt-1 text-xs text-muted">Also guardian of {g.students.filter((x) => x.studentId !== id).map((x) => x.student.name).join(", ")}</p>}
                  {manage && <div className="mt-3 space-y-2">
                    <p className="label">Parent portal login</p>
                    <LoginCard kind="guardian" id={g.id} user={g.user} />
                    <Confirm action={unlinkGuardian.bind(null, id, g.id)} label="Unlink" title="Unlink guardian?" text={`${g.name} will no longer see this student.`} />
                  </div>}
                </li>
              ))}
            </ul>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Enrollment history">
              <DataTable rows={st.enrollments} empty="No enrollment" columns={[
                { label: "Session", render: (e) => e.session.name }, { label: "Class", render: (e) => `${e.section.class.name} – ${e.section.name}` },
                { label: "Period", render: (e) => `${fmtDate(e.startDate)} – ${e.endDate ? fmtDate(e.endDate) : "now"}` }, { label: "Outcome", render: (e) => <Badge>{e.status}</Badge> },
              ]} />
            </Card>
            <Card title="History">
              <ul className="space-y-3">
                {st.events.map((e) => <li key={e.id} className="border-l-2 border-brand pl-3 text-sm"><p className="font-semibold">{e.type}</p><p className="text-muted">{fmtDate(e.date)} · {e.byName}{e.note ? ` · ${e.note}` : ""}</p></li>)}
              </ul>
            </Card>
          </div>
          {manage && <Documents kind="student" id={id} files={st.documents} />}
        </div>
      )}
    </>
  );
}
