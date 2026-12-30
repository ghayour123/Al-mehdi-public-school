import { BadgeCheck, BookOpen } from "lucide-react";
import { db } from "@/lib/db";
import { getContent } from "@/lib/content";
import { getPhotos } from "@/lib/photos";
import { Heading, PageHero, Section } from "@/components/site";
import { Photo } from "@/components/photo";
import { lines } from "@/lib/utils";

export const metadata = { title: "Academics" };
export default async function Academics() {
  const [a, classes, subjects, session, photos] = await Promise.all([
    getContent("academics"),
    db.schoolClass.findMany({ orderBy: { sortOrder: "asc" } }),
    db.subject.findMany({ orderBy: { name: "asc" } }),
    db.academicSession.findFirst({ where: { isCurrent: true } }),
    getPhotos(),
  ]);
  return (
    <>
      <PageHero eyebrow="Academics" title="Classes, subjects and learning" text={a.intro} pic={photos.lesson} />
      <Section eyebrow={session ? `Session ${session.name}` : "Structure"} title="Our classes">
        {classes.length ? (
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((c, i) => (
              <li key={c.id} className="reveal group relative overflow-hidden rounded-t-[7rem] rounded-b-3xl border border-line bg-surface px-7 pb-8 pt-14 text-center transition hover:-translate-y-1 hover:border-gold">
                <span className="font-display text-6xl italic text-gold">{i + 1}</span>
                <h3 className="mt-3 font-display text-2xl">{c.name}</h3>
                {c.description && <p className="mt-2 text-sm text-muted">{c.description}</p>}
              </li>
            ))}
          </ol>
        ) : <p className="rounded-3xl border border-dashed border-line p-8 text-muted">The class list will be published soon.</p>}
      </Section>
      {subjects.length > 0 && (
        <Section tone="bg-surface2" eyebrow="Curriculum" title="Subjects taught">
          <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-4">{subjects.map((s) => <li key={s.id} className="reveal flex items-center gap-3 border-t border-line py-4 font-display text-xl"><BookOpen size={17} className="text-teal" />{s.name}</li>)}</ul>
        </Section>
      )}
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-20 sm:py-28 lg:grid-cols-2">
        <div>
          <Heading eyebrow="Approach" title="Teaching and learning" />
          <ul className="mt-8">{lines(a.approach).map((x) => <li key={x} className="reveal flex items-center gap-4 border-t border-line py-4 font-medium"><BadgeCheck className="shrink-0 text-teal" size={21} />{x}</li>)}</ul>
        </div>
        <div className="relative pb-14 pl-10 sm:pl-20">
          <Photo pic={photos.activity} className="reveal h-96 rounded-3xl" />
          <Photo pic={photos.books} sizes="25vw" className="absolute bottom-0 left-0 h-40 w-56 rounded-3xl border-8 border-bg sm:h-48 sm:w-72" />
        </div>
      </section>
      {a.activities && <Section tone="bg-surface2" eyebrow="Beyond lessons" title="Academic activities"><ul className="grid gap-x-10 sm:grid-cols-2">{lines(a.activities).map((x) => <li key={x} className="border-t border-line py-4">{x}</li>)}</ul></Section>}
    </>
  );
}
