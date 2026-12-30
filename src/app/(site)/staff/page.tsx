import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/db";
import { getPhotos } from "@/lib/photos";
import { Heading, PageHero, Section } from "@/components/site";
import { Photo } from "@/components/photo";

export const metadata = { title: "Teachers and staff" };
export default async function Staff() {
  const [staff, photos] = await Promise.all([
    db.staff.findMany({
      where: { showOnWebsite: true, active: true }, orderBy: [{ type: "asc" }, { name: "asc" }],
      // Only public columns are selected: contact details and CNIC never reach this page.
      select: { id: true, name: true, designation: true, department: true, qualification: true, publicBio: true, photoId: true, type: true },
    }),
    getPhotos(),
  ]);
  const groups = [["Teachers", staff.filter((s) => s.type === "TEACHER")], ["Staff", staff.filter((s) => s.type === "NON_TEACHING")]] as const;
  return (
    <>
      <PageHero eyebrow="Our people" title="Teachers and staff" text="The people who look after our pupils' learning, day after day." pic={photos.teacher} position="70% center" />
      {!staff.length && <Section><p className="rounded-3xl border border-dashed border-line p-8 text-muted">Staff profiles will be published here once the school has approved them.</p></Section>}
      {groups.filter(([, g]) => g.length).map(([label, group]) => (
        <Section key={label} eyebrow="Meet" title={label}>
          <ul className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {group.map((s) => (
              <li key={s.id} className="reveal group text-center">
                <div className="arch relative flex aspect-[4/5] items-center justify-center overflow-hidden bg-brand-soft ring-1 ring-line transition group-hover:ring-4 group-hover:ring-gold">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {s.photoId ? <img src={`/files/${s.photoId}`} alt="" loading="lazy" className="size-full object-cover" /> : <span className="font-display text-6xl text-brand">{s.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>}
                </div>
                <h3 className="mt-4 font-display text-xl">{s.name}</h3>
                <p className="mt-1 text-xs font-bold uppercase tracking-wider text-accent">{s.designation}</p>
                <p className="mt-1 text-xs text-muted">{[s.department, s.qualification].filter(Boolean).join(" · ")}</p>
                {s.publicBio && <p className="mt-3 text-sm text-muted">{s.publicBio}</p>}
              </li>
            ))}
          </ul>
        </Section>
      ))}
      <section className="bg-surface2">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 lg:grid-cols-2">
          <Photo pic={photos.classroom} className="reveal h-80 rounded-3xl" />
          <div>
            <Heading eyebrow="In the classroom" title="Questions are welcome here" text="A child who can say “I did not understand” has already begun to learn. We want our classrooms to make that easy." />
            <Link href="/academics" className="btn-primary mt-8">How we teach<ArrowRight size={15} /></Link>
          </div>
        </div>
      </section>
    </>
  );
}
