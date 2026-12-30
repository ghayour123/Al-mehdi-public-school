import Link from "next/link";
import { db } from "@/lib/db";
import { fmtDate, fmtDateTime, title, WEEKDAYS } from "@/lib/utils";
import { Badge, Card, DataTable, Field, Select } from "./ui";
import { ActionForm, Confirm, Modal } from "./client";
import { addAssignment, addPapers, createLogin, deleteDocument, moveStock, removeAssignment, removePaper, resetLogin, setPublished, uploadDocument } from "@/app/actions/school";
import { tally } from "@/lib/services/attendance";

export async function sectionOptions(where: object = { session: { isCurrent: true } }) {
  const rows = await db.section.findMany({ where, include: { class: true }, orderBy: [{ class: { sortOrder: "asc" } }, { name: "asc" }] });
  return rows.map((s) => ({ value: s.id, label: `${s.class.name} – ${s.name}` }));
}
const subjectOptions = async () => (await db.subject.findMany({ orderBy: { name: "asc" } })).map((s) => ({ value: s.id, label: s.name }));

export function LoginCard({ kind, id, user }: { kind: "student" | "guardian" | "staff"; id: string; user: { id: string; username: string; active: boolean; lastLoginAt: Date | null } | null }) {
  return user ? (
    <div className="space-y-3 text-sm">
      <p>Username <span className="font-mono font-semibold">{user.username}</span> <Badge>{user.active ? "Active" : "Inactive"}</Badge></p>
      <p className="text-muted">Last sign-in: {fmtDateTime(user.lastLoginAt)}</p>
      <Modal label="Reset password" title="Reset password?" className="btn-secondary btn-sm">
        <p className="mb-4 text-sm text-muted">A new temporary password is issued and all their sessions are signed out.</p>
        <ActionForm action={resetLogin.bind(null, kind, user.id)} submit="Reset password" />
      </Modal>
    </div>
  ) : (
    <ActionForm action={createLogin.bind(null, kind, id)} submit="Create portal login" submitClass="btn-secondary btn-sm" />
  );
}

export function Documents({ kind, id, files }: { kind: "student" | "staff"; id: string; files: { id: string; originalName: string; category: string | null; createdAt: Date }[] }) {
  return (
    <Card title="Documents" action={
      <Modal label="Upload" title="Upload document" className="btn-secondary btn-sm">
        <ActionForm action={uploadDocument.bind(null, kind, id)} submit="Upload" reset className="grid gap-3">
          <Field label="Document type" name="category" placeholder={kind === "student" ? "B-Form, birth certificate, admission form…" : "CNIC, degree, contract…"} required />
          <Field label="File (PDF or image, up to 8 MB)" name="file" type="file" accept="image/*,application/pdf" required />
        </ActionForm>
      </Modal>
    }>
      <DataTable rows={files} empty="No documents uploaded" columns={[
        { label: "Type", render: (f) => f.category },
        { label: "File", render: (f) => <a className="link" href={`/files/${f.id}`} target="_blank">{f.originalName}</a> },
        { label: "Added", render: (f) => fmtDateTime(f.createdAt) },
        { label: "", render: (f) => <Confirm action={deleteDocument.bind(null, kind, f.id)} label="Delete" title="Delete document?" text={`${f.originalName} will be permanently removed.`} /> },
      ]} />
    </Card>
  );
}

export async function StaffPanel({ id }: { id: string }) {
  const s = await db.staff.findUniqueOrThrow({
    where: { id },
    include: {
      user: true, documents: true, attendance: { orderBy: { date: "desc" }, take: 90 },
      assignments: { include: { subject: true, section: { include: { class: true, session: true } } } },
      classSections: { where: { session: { isCurrent: true } }, include: { class: true } },
      timetable: { where: { session: { isCurrent: true } } },
    },
  });
  const att = tally(s.attendance);
  const days = new Set(s.timetable.map((t) => t.weekday));
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Workload (current session)">
          <p className="text-sm">{s.timetable.length} periods a week on {days.size} day(s){days.size ? `: ${[...days].sort().map((d) => WEEKDAYS[d - 1].slice(0, 3)).join(", ")}` : ""}.</p>
          <p className="mt-2 text-sm">Class teacher of: {s.classSections.map((c) => `${c.class.name} ${c.name}`).join(", ") || "—"}</p>
        </Card>
        <Card title="Attendance (last 90 records)">
          <p className="font-display text-3xl font-semibold">{att.total ? `${att.percent}%` : "—"}</p>
          <p className="mt-1 text-sm text-muted">{att.PRESENT} present · {att.ABSENT} absent · {att.LEAVE} leave · {att.LATE} late</p>
        </Card>
        {s.type === "TEACHER" && <Card title="Portal login"><LoginCard kind="staff" id={id} user={s.user} /></Card>}
      </div>
      {s.type === "TEACHER" && (
        <Card title="Subject and class assignments" action={
          <Modal label="Assign" title="Assign subject" className="btn-secondary btn-sm">
            <ActionForm action={addAssignment.bind(null, id)} className="grid gap-3">
              <Select name="sectionId" label="Class and section" required all="— Select —" options={await sectionOptions()} />
              <Select name="subjectId" label="Subject" required all="— Select —" options={await subjectOptions()} />
              <p className="text-xs text-muted">If another teacher has this subject in this section, this replaces them.</p>
            </ActionForm>
          </Modal>
        }>
          <DataTable rows={s.assignments} empty="No subjects assigned" columns={[
            { label: "Class", render: (a) => `${a.section.class.name} – ${a.section.name}` },
            { label: "Subject", render: (a) => a.subject.name },
            { label: "Session", render: (a) => a.section.session.name },
            { label: "", render: (a) => <Confirm action={removeAssignment.bind(null, a.id)} label="Remove" title="Remove assignment?" text="The teacher loses access to this class for this subject." /> },
          ]} />
        </Card>
      )}
      <Documents kind="staff" id={id} files={s.documents} />
    </>
  );
}

export async function InventoryPanel({ id }: { id: string }) {
  const item = await db.inventoryItem.findUniqueOrThrow({ where: { id } });
  const movements = await db.stockMovement.findMany({ where: { itemId: id }, include: { student: true }, orderBy: { at: "desc" }, take: 100 });
  return (
    <>
      <Card title={`Stock: ${item.quantity} ${item.unit}`} action={item.quantity <= item.lowStock ? <Badge>Low stock</Badge> : undefined}>
        <ActionForm action={moveStock.bind(null, id)} submit="Record" reset className="grid items-end gap-3 sm:grid-cols-3">
          <Select name="type" label="Action" required options={[{ value: "IN", label: "Receive stock" }, { value: "DISTRIBUTE", label: "Give to student(s)" }, { value: "RETURN", label: "Student return" }, { value: "OUT", label: "Issue / write off" }, { value: "ADJUST", label: "Correct count to…" }]} />
          <Field label="Quantity (per student)" name="quantity" type="number" min={0} required />
          <Field label="Note" name="note" />
          <Field label="Student admission no." name="admissionNo" placeholder="AM-2026-0001" />
          <Select name="sectionId" label="…or whole section" all="—" options={await sectionOptions()} />
        </ActionForm>
      </Card>
      <Card title="History (latest 100)">
        <DataTable rows={movements} empty="No stock movements" columns={[
          { label: "When", render: (m) => fmtDateTime(m.at) },
          { label: "Action", render: (m) => title(m.type) },
          { label: "Change", render: (m) => (m.change > 0 ? `+${m.change}` : m.change) },
          { label: "Student", render: (m) => (m.student ? <Link className="link" href={`/admin/students/${m.student.id}`}>{m.student.name}</Link> : "—") },
          { label: "Note", render: (m) => m.note ?? "" },
          { label: "By", render: (m) => m.byName },
        ]} />
      </Card>
    </>
  );
}

export async function ExamPanel({ id }: { id: string }) {
  const exam = await db.exam.findUniqueOrThrow({
    where: { id },
    include: { papers: { include: { subject: true, section: { include: { class: true, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } } }, _count: { select: { marks: true } } }, orderBy: [{ section: { class: { sortOrder: "asc" } } }, { section: { name: "asc" } }, { subject: { name: "asc" } }] } },
  });
  const sections = [...new Map(exam.papers.map((p) => [p.sectionId, `${p.section.class.name} – ${p.section.name}`]))];
  return (
    <>
      <Card title="Result publication" action={<Badge>{exam.published ? "Published" : "Draft"}</Badge>}>
        <p className="mb-3 text-sm text-muted">Students and parents see marks only after publishing. Teachers cannot edit published marks.</p>
        <ActionForm action={setPublished.bind(null, id, !exam.published)} submit={exam.published ? "Unpublish results" : "Publish results"} submitClass="btn-secondary" />
        {sections.length > 0 && <p className="mt-4 flex flex-wrap gap-3 text-sm">View results: {sections.map(([sid, label]) => <Link key={sid} className="link" href={`/admin/results?exam=${id}&section=${sid}`}>{label}</Link>)}</p>}
      </Card>
      <Card title="Subject papers" action={
        <Modal label="Add papers" title="Add papers" className="btn-secondary btn-sm">
          <ActionForm action={addPapers.bind(null, id)} className="grid gap-3 sm:grid-cols-2">
            <Select name="sectionId" label="Section" required all="— Select —" options={await sectionOptions({ sessionId: exam.sessionId })} />
            <Select name="subjectId" label="Subject" all="All assigned subjects" options={await subjectOptions()} />
            <Field label="Total marks" name="maxMarks" type="number" defaultValue={100} required />
            <Field label="Pass marks" name="passMarks" type="number" defaultValue={40} required />
            <Field label="Date (optional)" name="date" type="date" />
          </ActionForm>
        </Modal>
      }>
        <DataTable rows={exam.papers} empty="No papers yet" columns={[
          { label: "Class", render: (p) => `${p.section.class.name} – ${p.section.name}` },
          { label: "Subject", render: (p) => p.subject.name },
          { label: "Date", render: (p) => fmtDate(p.date) },
          { label: "Marks", render: (p) => `${p.maxMarks} (pass ${p.passMarks})` },
          { label: "Entered", render: (p) => `${p._count.marks}/${p.section._count.enrollments}` },
          { label: "", render: (p) => <span className="flex gap-2"><Link className="btn-secondary btn-sm" href={`/admin/marks?paper=${p.id}`}>Marks</Link><Confirm action={removePaper.bind(null, p.id)} label="Remove" title="Remove paper?" text="Only papers without marks can be removed." /></span> },
        ]} />
      </Card>
    </>
  );
}
