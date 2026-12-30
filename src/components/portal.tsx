import { db } from "@/lib/db";
import { announcementsWhere } from "@/lib/services/scope";
import type { CurrentUser } from "@/lib/auth";
import { Badge, Card, EmptyState, PageHeader } from "./ui";
import { ActionForm } from "./client";
import { fmtDateTime } from "@/lib/utils";
import { markRead } from "@/app/actions/portal";

export async function unreadCount(user: CurrentUser) {
  return db.announcement.count({ where: { ...(await announcementsWhere(user)), reads: { none: { userId: user.id } } } });
}

export async function Notices({ user, limit = 50, heading = true }: { user: CurrentUser; limit?: number; heading?: boolean }) {
  const rows = await db.announcement.findMany({ where: await announcementsWhere(user), include: { class: true, reads: { where: { userId: user.id } } }, orderBy: { publishAt: "desc" }, take: limit });
  const list = rows.length ? (
    <ul className="space-y-3">
      {rows.map((n) => (
        <li key={n.id} className="rounded-xl border border-line p-4">
          <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{n.title}</h3>{!n.reads.length && <Badge tone="warn">New</Badge>}{n.class && <Badge tone="brand">{n.class.name}</Badge>}</div>
          <p className="mt-1 text-xs text-muted">{fmtDateTime(n.publishAt)}</p>
          <p className="mt-2 whitespace-pre-line text-sm">{n.body}</p>
        </li>
      ))}
    </ul>
  ) : <EmptyState title="No announcements" />;
  if (!heading) return <Card title="Latest announcements">{list}</Card>;
  return (
    <>
      <PageHeader title="Announcements">
        {rows.some((n) => !n.reads.length) && <ActionForm action={markRead} submit="Mark all as read" submitClass="btn-secondary" />}
      </PageHeader>
      {list}
    </>
  );
}

export async function SchoolContact() {
  const { getContent } = await import("@/lib/content");
  const s = await getContent("site");
  return (
    <Card title="Contact the school">
      <p className="text-sm">{s.address}</p>
      {s.phone && <p className="text-sm"><a className="link" href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>{s.phone}</a></p>}
      {s.email && <p className="text-sm"><a className="link" href={`mailto:${s.email}`}>{s.email}</a></p>}
      {s.hours && <p className="mt-2 whitespace-pre-line text-sm text-muted">{s.hours}</p>}
    </Card>
  );
}
