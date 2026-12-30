import Link from "next/link";
import { db } from "@/lib/db";
import { can, requirePermission } from "@/lib/auth";
import { Badge, Card, DataTable, Field, Filters, PageHeader, PAGE_SIZE, Pagination, Select } from "@/components/ui";
import { ActionForm, Modal } from "@/components/client";
import { handleMessage, updateInquiry } from "@/app/actions/site";
import { fmtDate, fmtDateTime, pageOf, str, title, type SearchParams } from "@/lib/utils";
import type { InquiryStatus } from "@/generated/prisma/enums";

export const metadata = { title: "Admissions" };
const STATUS = ["NEW", "CONTACTED", "ACCEPTED", "REJECTED", "ADMITTED"];
export default async function Admissions({ searchParams }: { searchParams: SearchParams }) {
  const user = await requirePermission("admissions.manage");
  const sp = await searchParams;
  const q = str(sp.q), status = str(sp.status), page = pageOf(sp.page);
  const where = {
    ...(STATUS.includes(status) && { status: status as InquiryStatus }),
    ...(q && { OR: [{ childName: { contains: q, mode: "insensitive" as const } }, { guardianName: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }, { reference: { contains: q.toUpperCase() } }] }),
  };
  const [rows, total, messages] = await Promise.all([
    db.admissionInquiry.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    db.admissionInquiry.count({ where }),
    db.contactMessage.findMany({ orderBy: [{ handled: "asc" }, { createdAt: "desc" }], take: 30 }),
  ]);
  return (
    <>
      <PageHeader title="Admissions & messages" />
      <div className="card mb-6">
        <Filters q={q} searchLabel="Child, guardian, phone, reference…"><Select name="status" label="Status" all="All" defaultValue={status} options={STATUS.map((v) => ({ value: v, label: title(v) }))} /></Filters>
        <DataTable rows={rows} empty="No admission inquiries" columns={[
          { label: "Reference", render: (r) => <span className="font-mono text-xs">{r.reference}</span> },
          { label: "Child", render: (r) => `${r.childName} (born ${fmtDate(r.dob)})` },
          { label: "Class", render: (r) => r.classSought },
          { label: "Guardian", render: (r) => <>{r.guardianName}<br /><a className="link" href={`tel:${r.phone}`}>{r.phone}</a></> },
          { label: "Status", render: (r) => <Badge>{r.status}</Badge> },
          { label: "Actions", render: (r) => (
            <span className="flex gap-2">
              <Modal label="Update" title={`Inquiry ${r.reference}`} className="btn-secondary btn-sm">
                {r.message && <p className="mb-3 rounded-xl bg-surface2 p-3 text-sm">{r.message}</p>}
                <ActionForm action={updateInquiry.bind(null, r.id)} className="grid gap-3">
                  <Select name="status" label="Status (visible to the family)" defaultValue={r.status} options={STATUS.map((v) => ({ value: v, label: title(v) }))} />
                  <Field label="Office notes (private)" name="officeNotes" defaultValue={r.officeNotes ?? ""} />
                </ActionForm>
              </Modal>
              {can(user, "students.manage") && r.status !== "ADMITTED" && <Link className="btn-primary btn-sm" href={`/admin/students/new?inquiry=${r.id}`}>Admit</Link>}
            </span>
          ) },
        ]} />
        <Pagination page={page} total={total} params={sp} />
      </div>
      <Card title="Contact form messages (latest 30)">
        <DataTable rows={messages} empty="No messages" columns={[
          { label: "Received", render: (m) => fmtDateTime(m.createdAt) },
          { label: "From", render: (m) => <>{m.name}<br />{m.phone}{m.email ? ` · ${m.email}` : ""}</> },
          { label: "Message", render: (m) => <span className="block max-w-md whitespace-pre-line">{m.message}</span> },
          { label: "Status", render: (m) => <ActionForm action={handleMessage.bind(null, m.id, !m.handled)} submit={m.handled ? "Handled ✓" : "Mark handled"} submitClass="btn-secondary btn-sm" /> },
        ]} />
      </Card>
    </>
  );
}
