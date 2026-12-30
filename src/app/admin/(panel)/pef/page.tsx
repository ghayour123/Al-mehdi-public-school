import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, FileText } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Card, PageHeader, StatCard } from "@/components/ui";

export const metadata = { title: "PEF records" };
export default async function Pef() {
  await requirePermission("pef.manage");
  const active = { status: "ACTIVE" as const };
  const [verified, pending, issue, noBform, noPhoto, noCnic, docs] = await Promise.all([
    db.student.count({ where: { ...active, verification: "VERIFIED" } }),
    db.student.count({ where: { ...active, verification: "PENDING" } }),
    db.student.count({ where: { ...active, verification: "ISSUE" } }),
    db.student.count({ where: { ...active, bForm: null } }),
    db.student.count({ where: { ...active, photoId: null } }),
    db.student.count({ where: { ...active, guardians: { none: { guardian: { cnic: { not: null } } } } } }),
    db.officeDocument.count(),
  ]);
  const link = (href: string, label: string, text: string) => <Link href={href} className="block rounded-xl border border-line p-4 transition hover:border-brand"><p className="font-semibold">{label}</p><p className="text-sm text-muted">{text}</p></Link>;
  return (
    <>
      <PageHeader title="PEF records" text="Record keeping to support Punjab Education Foundation administration." />
      <p className="mb-6 rounded-2xl border border-warn/30 bg-warn-soft p-4 text-sm text-warn">
        This system does not connect to PEF&apos;s online portal and does not define official formats. Confirm current requirements with PEF or the district office, then set up fields and report templates to match.
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Verified" value={verified} icon={CheckCircle2} href="/admin/students?verification=VERIFIED" />
        <StatCard label="Pending verification" value={pending} icon={Clock} href="/admin/students?verification=PENDING" />
        <StatCard label="With issues" value={issue} icon={AlertTriangle} href="/admin/students?verification=ISSUE" />
        <StatCard label="Office documents" value={docs} icon={FileText} href="/admin/documents" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Records with missing details (active students)">
          <ul className="space-y-2 text-sm">
            {[["No B-Form number", noBform], ["No photograph", noPhoto], ["No guardian CNIC", noCnic]].map(([l, n]) => <li key={l} className="flex justify-between border-b border-line pb-2"><span>{l}</span><strong>{n}</strong></li>)}
          </ul>
        </Card>
        <Card title="Tools">
          <div className="grid gap-3 sm:grid-cols-2">
            {link("/admin/report-templates", "Report templates", "Pick columns and export")}
            {link("/admin/custom-fields", "Extra student fields", "Capture new details")}
            {link("/admin/documents", "Office documents", "Private file store")}
            {link("/admin/facilities", "Facilities record", "Rooms and resources")}
            {link("/admin/reports?type=distribution", "Class-wise enrolment", "Boys, girls, totals")}
            {link("/admin/reports?type=books", "Book distribution", "Free books given")}
          </div>
        </Card>
      </div>
    </>
  );
}
