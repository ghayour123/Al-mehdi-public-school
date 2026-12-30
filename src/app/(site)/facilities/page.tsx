import { School } from "lucide-react";
import { db } from "@/lib/db";
import { getContent } from "@/lib/content";
import { getPhotos } from "@/lib/photos";
import { Line, PageHero, Section, Tile } from "@/components/site";

export const metadata = { title: "Facilities" };
export default async function Facilities() {
  const [c, rows, photos] = await Promise.all([getContent("facilities"), db.facilityRecord.findMany({ where: { showOnWebsite: true }, orderBy: { name: "asc" } }), getPhotos()]);
  return (
    <>
      <PageHero eyebrow="Facilities" title="Resources for learning" text={c.intro} pic={photos.library} />
      <Section eyebrow="What we provide" title="Listed by the school">
        {rows.length ? <ul className="grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">{rows.map((f) => <Line key={f.id} icon={<School size={20} />} title={f.name} text={f.description} />)}</ul>
          : <p className="rounded-3xl border border-dashed border-line p-8 text-muted">The school&apos;s list of facilities will be published here. Please visit the office to see them for yourself.</p>}
      </Section>
      <Section tone="bg-surface2" eyebrow="School life" title="How children spend their day" text="Illustrative photographs of the kinds of learning we value.">
        <div className="grid auto-rows-[18rem] gap-4 md:grid-cols-6">
          <Tile pic={photos.room} title="In class" className="md:col-span-4" />
          <Tile pic={photos.story} title="With books" className="md:col-span-2" />
          <Tile pic={photos.drawing} title="Making things" className="md:col-span-2" />
          <Tile pic={photos.sports} title="At play" className="md:col-span-2" />
          <Tile pic={photos.event} title="Together" className="md:col-span-2" position="center 20%" />
        </div>
      </Section>
    </>
  );
}
