import Link from "next/link";
import { db } from "@/lib/db";
import { getPhotos } from "@/lib/photos";
import { youtubeId } from "@/lib/resources";
import { PageHero, Section, Tile } from "@/components/site";
import { EmptyState, Pagination } from "@/components/ui";
import { pageOf, str, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Gallery" };
export default async function Gallery({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const category = str(sp.category), type = str(sp.type), page = pageOf(sp.page);
  const where = { published: true, ...(category && { categoryId: category }), ...((type === "PHOTO" || type === "VIDEO") && { type: type as "PHOTO" | "VIDEO" }) };
  const [items, total, categories, photos] = await Promise.all([
    db.galleryItem.findMany({ where, include: { category: true }, orderBy: { createdAt: "desc" }, skip: (page - 1) * 12, take: 12 }),
    db.galleryItem.count({ where }),
    db.galleryCategory.findMany({ orderBy: { name: "asc" } }),
    getPhotos(),
  ]);
  const chip = (on: boolean) => (on ? "btn-primary btn-sm" : "btn-secondary btn-sm");
  const samples = [
    [photos.reading, "Reading together"], [photos.sports, "Games"], [photos.lesson, "In lessons"], [photos.drawing, "Creative work"],
    [photos.activity, "Taking part"], [photos.teacher, "Teaching"], [photos.library, "Books"], [photos.classroom, "Classroom"], [photos.story, "Story time"],
  ] as const;
  return (
    <>
      <PageHero eyebrow="Gallery" title="School life in pictures and video" text="Moments from classrooms, activities and events." pic={photos.drawing} />
      <Section>
        <div className="mb-8 flex flex-wrap gap-2">
          <Link href="/gallery" className={chip(!category && !type)}>All</Link>
          {categories.map((c) => <Link key={c.id} href={`?category=${c.id}`} className={chip(category === c.id)}>{c.name}</Link>)}
          <Link href="?type=VIDEO" className={chip(type === "VIDEO")}>Videos</Link>
        </div>
        {items.length ? (
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>figure]:mb-4">
            {items.map((g) => (
              <figure key={g.id} className="zoom card break-inside-avoid overflow-hidden">
                {g.type === "VIDEO" && youtubeId(g.videoUrl) ? (
                  <iframe className="aspect-video w-full" src={`https://www.youtube-nocookie.com/embed/${youtubeId(g.videoUrl)}`} title={g.title} loading="lazy" allow="encrypted-media; picture-in-picture" allowFullScreen />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <a href={`/files/${g.imageId}`} target="_blank" className="block overflow-hidden"><img src={`/files/${g.imageId}`} alt={g.title} loading="lazy" className="w-full" /></a>
                )}
                <figcaption className="p-4"><span className="block font-display text-lg">{g.title}</span><span className="text-xs font-bold uppercase tracking-wider text-accent">{g.category.name}</span></figcaption>
              </figure>
            ))}
          </div>
        ) : category || type ? (
          <div className="card"><EmptyState title="Photos will appear here" text="The school has not published any gallery items in this view yet." /></div>
        ) : (
          <>
            <p className="mb-6 rounded-2xl bg-accent-soft px-5 py-3 text-sm font-medium">These are illustrative photographs. The school&apos;s own gallery will replace them once pictures are published.</p>
            <div className="grid auto-rows-[17rem] gap-4 sm:grid-cols-2 lg:grid-cols-3">{samples.map(([p, t], i) => <Tile key={t} pic={p} title={t} className={i === 0 || i === 7 ? "lg:col-span-2" : ""} />)}</div>
          </>
        )}
        {total > 12 && <Pagination page={page} total={total} params={sp} size={12} />}
      </Section>
    </>
  );
}
