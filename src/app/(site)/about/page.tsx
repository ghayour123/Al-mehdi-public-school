import Link from "next/link";
import { ArrowRight, BadgeCheck } from "lucide-react";
import { getContent } from "@/lib/content";
import { getPhotos } from "@/lib/photos";
import { Heading, PageHero, Section } from "@/components/site";
import { Photo } from "@/components/photo";
import { lines } from "@/lib/utils";

export const metadata = { title: "About us" };
export default async function About() {
  const [a, pef, photos] = await Promise.all([getContent("about"), getContent("pef"), getPhotos()]);
  return (
    <>
      <PageHero eyebrow="About us" title="A school for every family" text={a.intro} pic={photos.classroom} />
      {a.history && <Section eyebrow="Our story" title="History" text={a.history} />}
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-20 sm:py-28 lg:grid-cols-2">
        <Photo pic={photos.teacher} className="reveal arch h-[28rem] sm:h-[36rem]" position="70% center" />
        <div className="grid gap-10">
          {[["Our mission", a.mission], ["Our vision", a.vision], ["Educational philosophy", a.philosophy]].map(([t, d]) => (
            <div key={t} className="reveal border-l-2 border-gold pl-7">
              <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.2em] text-accent">{t}</h2>
              <p className="mt-3 font-display text-2xl leading-snug">{d}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="bg-surface2">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 lg:grid-cols-2">
          <div>
            <Heading eyebrow="Objectives" title="What we work towards" />
            <ul className="mt-8">{lines(a.objectives).map((o) => <li key={o} className="reveal flex items-center gap-4 border-t border-line py-4 font-medium"><BadgeCheck className="shrink-0 text-teal" size={21} />{o}</li>)}</ul>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Photo pic={photos.reading} sizes="25vw" className="reveal h-full min-h-72 rounded-3xl" />
            <div className="grid gap-4"><Photo pic={photos.drawing} sizes="25vw" className="reveal h-56 rounded-3xl" /><Photo pic={photos.lesson} sizes="25vw" className="reveal h-56 rounded-3xl" /></div>
          </div>
        </div>
      </section>
      <section className="bg-night text-white">
        <div className="mx-auto max-w-4xl px-4 py-20 text-center">
          <Heading light center eyebrow="Affiliation" title="Punjab Education Foundation" text={pef.statement} />
          <Link href="/admissions" className="btn-gold btn-lg mt-9">How to join<ArrowRight size={16} /></Link>
        </div>
      </section>
    </>
  );
}
