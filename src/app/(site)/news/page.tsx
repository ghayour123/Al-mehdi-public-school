import Link from "next/link";
import { db } from "@/lib/db";
import { getPhotos } from "@/lib/photos";
import { announcementsWhere } from "@/lib/services/scope";
import { PageHero, Section } from "@/components/site";
import { Photo } from "@/components/photo";
import { EmptyState, Pagination } from "@/components/ui";
import { fmtDateTime, pageOf, type SearchParams } from "@/lib/utils";

export const metadata = { title: "News and events" };
export default async function News({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams, page = pageOf(sp.page), where = await announcementsWhere(null);
  const [news, total, events, photos] = await Promise.all([
    db.announcement.findMany({ where, orderBy: { publishAt: "desc" }, skip: (page - 1) * 9, take: 9 }),
    db.announcement.count({ where }),
    db.event.findMany({ where: { published: true }, orderBy: { startAt: "desc" }, take: 12 }),
    getPhotos(),
  ]);
  const now = new Date();
  const fallback = [photos.event, photos.sports, photos.drawing];
  return (
    <>
      <PageHero eyebrow="News & events" title="What is happening at school" text="Public notices and school events. No login needed." pic={photos.activity} />
      <Section eyebrow="Notice board" title="Announcements and notices">
        {news.length ? (
          <ul>{news.map((n) => (
            <li key={n.id} className="reveal border-t border-line">
              <Link href={`/news/${n.id}`} className="group grid gap-2 py-7 md:grid-cols-[13rem_1fr_auto] md:gap-8">
                <p className="text-xs font-bold uppercase tracking-wider text-accent">{fmtDateTime(n.publishAt)}</p>
                <div><h3 className="font-display text-2xl group-hover:text-brand">{n.title}</h3><p className="mt-2 line-clamp-2 text-sm text-muted">{n.body}</p></div>
                <span className="link self-center text-sm">Read →</span>
              </Link>
            </li>
          ))}</ul>
        ) : <div className="card"><EmptyState title="No announcements at the moment" /></div>}
        {total > 9 && <Pagination page={page} total={total} params={sp} size={9} />}
      </Section>
      <Section tone="bg-surface2" eyebrow="Calendar" title="Events">
        {events.length ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{events.map((e, i) => (
          <article key={e.id} className="reveal card overflow-hidden">
            <Photo pic={e.imageId ? { src: `/files/${e.imageId}`, alt: e.title, stock: false } : fallback[i % fallback.length]} className="h-52" sizes="33vw" />
            <div className="p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-teal">{e.startAt > now ? "Upcoming · " : ""}{fmtDateTime(e.startAt)}</p>
              <h3 className="mt-2 font-display text-2xl">{e.title}</h3>
              {e.location && <p className="text-sm font-semibold">{e.location}</p>}
              <p className="mt-2 whitespace-pre-line text-sm text-muted">{e.description}</p>
            </div>
          </article>
        ))}</div> : <div className="card"><EmptyState title="No events published yet" /></div>}
      </Section>
    </>
  );
}
