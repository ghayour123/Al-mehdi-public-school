import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, BookOpen, CalendarDays, HeartHandshake, LineChart, School, Users } from "lucide-react";
import { db } from "@/lib/db";
import { getContent } from "@/lib/content";
import { getPhotos } from "@/lib/photos";
import { announcementsWhere } from "@/lib/services/scope";
import { Heading, Line, Section, Tile } from "@/components/site";
import { Photo } from "@/components/photo";
import { fmtDateTime, lines } from "@/lib/utils";

export default async function Home() {
  const [site, home, about, pef, academics, photos, classes, facilities, staff, news, events, gallery, testimonials] = await Promise.all([
    getContent("site"), getContent("home"), getContent("about"), getContent("pef"), getContent("academics"), getPhotos(),
    db.schoolClass.findMany({ orderBy: { sortOrder: "asc" } }),
    db.facilityRecord.findMany({ where: { showOnWebsite: true }, orderBy: { name: "asc" }, take: 6 }),
    // Public columns only: contact details and CNIC never reach a public page.
    db.staff.findMany({ where: { showOnWebsite: true, active: true }, orderBy: [{ type: "asc" }, { name: "asc" }], take: 4, select: { id: true, name: true, designation: true, photoId: true } }),
    db.announcement.findMany({ where: await announcementsWhere(null), orderBy: { publishAt: "desc" }, take: 3 }),
    db.event.findMany({ where: { published: true, startAt: { gte: new Date() } }, orderBy: { startAt: "asc" }, take: 3 }),
    db.galleryItem.findMany({ where: { published: true, type: "PHOTO", imageId: { not: null } }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.testimonial.findMany({ where: { published: true }, take: 3 }),
  ]);
  const why = lines(home.why).map((l) => l.split("|").map((x) => x.trim()));
  const icons = [BadgeCheck, BookOpen, School, HeartHandshake, LineChart, Users];
  const words = home.headline.split(" ");
  const tail = words.length > 3 ? words.splice(-3).join(" ") : "";
  const shots = gallery.length
    ? gallery.map((g) => ({ pic: { src: `/files/${g.imageId}`, alt: g.title, stock: false }, title: g.title }))
    : [{ pic: photos.reading, title: "Reading" }, { pic: photos.sports, title: "Play" }, { pic: photos.drawing, title: "Creativity" }, { pic: photos.activity, title: "Taking part" }, { pic: photos.event, title: "School events" }];

  return (
    <>
      {/* Hero: three arched doorways */}
      <section className="relative overflow-hidden bg-night text-white">
        <div aria-hidden className="pattern absolute inset-0 opacity-[0.05]" />
        <div aria-hidden className="absolute -right-32 top-10 size-[38rem] rounded-full bg-[#2b46a0]/40 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 lg:grid-cols-[1fr_1.05fr] lg:py-20">
          <div className="rise">
            <p className="eyebrow !text-gold">Punjab Education Foundation affiliated</p>
            <h1 className="mt-6 font-display text-[2.7rem] leading-[1.04] sm:text-[4.2rem]">{words.join(" ")} {tail && <em className="text-gold">{tail}</em>}</h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/75">{home.intro}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/admissions#inquiry" className="btn-gold btn-lg">Apply for admission<ArrowRight size={17} /></Link>
              <Link href="/about" className="btn-ghost btn-lg">Discover our school</Link>
            </div>
          </div>
          <div className="rise grid grid-cols-[1fr_1.45fr_1fr] items-end gap-3 [animation-delay:.15s] sm:gap-4">
            <Photo pic={photos.heroLeft} position={photos.heroLeft.stock ? "70% center" : "center"} eager sizes="(max-width:1024px) 30vw, 15vw" className="arch mb-2 h-52 sm:h-80" />
            <Photo pic={photos.hero} eager sizes="(max-width:1024px) 45vw, 24vw" position="center 60%" className="arch h-72 ring-4 ring-gold/80 sm:h-[31rem]" />
            <Photo pic={photos.heroRight} eager sizes="(max-width:1024px) 30vw, 15vw" className="arch mb-10 h-48 sm:h-72" />
          </div>
        </div>
      </section>

      {/* Facts band */}
      <div className="bg-gold text-on-gold">
        <dl className="mx-auto grid max-w-7xl grid-cols-3 divide-x divide-on-gold/15 px-4">
          {[["Rs 0", "Tuition fee"], ["Free", "Books provided"], ["PEF", "Affiliated school"]].map(([v, k]) => (
            <div key={k} className="flex flex-col items-center gap-1 px-2 py-6 text-center sm:flex-row sm:justify-center sm:gap-4">
              <dd className="order-1 font-display text-3xl font-semibold sm:text-5xl">{v}</dd>
              <dt className="order-2 text-[0.68rem] font-bold uppercase tracking-[0.16em] sm:text-left sm:text-xs">{k}</dt>
            </div>
          ))}
        </dl>
      </div>
      {home.notice && <p className="border-b border-line bg-surface px-4 py-4 text-center text-sm font-semibold">{home.notice} <Link className="link ml-2" href="/admissions">How to apply →</Link></p>}

      {/* Introduction */}
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-20 sm:py-28 lg:grid-cols-2">
        <div className="reveal relative pb-16 pr-12 sm:pr-24">
          <Photo pic={photos.classroom} className="arch h-[24rem] sm:h-[32rem]" />
          <Photo pic={photos.story} sizes="30vw" className="absolute bottom-0 right-0 h-40 w-48 rounded-3xl border-8 border-bg shadow-card sm:h-56 sm:w-72" />
        </div>
        <div>
          <Heading eyebrow="Welcome" title="A school built around the child, open to every family" text={about.intro} />
          <div className="reveal mt-8 border-l-2 border-gold pl-6">
            <p className="font-display text-2xl italic leading-snug">“{about.philosophy}”</p>
            <p className="mt-3 text-xs font-bold uppercase tracking-[0.18em] text-muted">Our approach to teaching</p>
          </div>
          <Link href="/about" className="btn-primary mt-9">More about us<ArrowRight size={15} /></Link>
        </div>
      </section>

      {/* Mission and vision */}
      <section className="bg-surface2">
        <div className="mx-auto grid max-w-7xl items-stretch gap-5 px-4 py-20 lg:grid-cols-[1fr_1.1fr_1fr]">
          <div className="reveal rounded-3xl bg-night p-8 text-white sm:p-10">
            <h2 className="eyebrow !text-gold">Our mission</h2>
            <p className="mt-6 font-display text-2xl leading-snug sm:text-[1.7rem]">{about.mission}</p>
          </div>
          <Photo pic={photos.teacher} className="reveal min-h-72 rounded-3xl" sizes="(max-width:1024px) 100vw, 33vw" position="70% center" />
          <div className="reveal rounded-3xl bg-brand p-8 text-on-brand sm:p-10">
            <h2 className="text-[0.7rem] font-bold uppercase tracking-[0.2em] opacity-80">Our vision</h2>
            <p className="mt-6 font-display text-2xl leading-snug sm:text-[1.7rem]">{about.vision}</p>
          </div>
        </div>
      </section>

      {/* Academics */}
      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:py-28 lg:grid-cols-[1fr_1.15fr]">
        <div>
          <Heading eyebrow="Academics" title="Classes that build one on another" text={academics.intro} />
          <Link href="/academics" className="btn-secondary mt-8">Explore academics<ArrowRight size={15} /></Link>
          <Photo pic={photos.lesson} className="reveal mt-10 hidden h-72 rounded-3xl lg:block" />
        </div>
        {classes.length ? (
          <ol className="self-center">
            {classes.map((c, i) => (
              <li key={c.id} className="reveal group flex items-center gap-6 border-b border-line py-5 first:border-t">
                <span className="w-10 font-display text-2xl italic text-accent">{String(i + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1"><h3 className="font-display text-2xl transition group-hover:text-brand sm:text-3xl">{c.name}</h3>{c.description && <p className="mt-1 text-sm text-muted">{c.description}</p>}</div>
                <ArrowUpRight aria-hidden className="shrink-0 text-muted transition group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-accent" />
              </li>
            ))}
          </ol>
        ) : <p className="self-center rounded-3xl border border-dashed border-line p-8 text-muted">The class list will be published here soon. Please ask the school office about admission to your child&apos;s class.</p>}
      </section>

      {/* Facilities and school life */}
      <Section tone="bg-surface2" eyebrow="Learning environment" title="Room to read, ask, make and play" text="Good schooling is more than the timetable. These are the parts of school life we care about.">
        <div className="grid auto-rows-[15rem] gap-4 md:grid-cols-4">
          <Tile pic={photos.library} title="Books and reading" text="Free books, and the habit of using them." className="md:col-span-2 md:row-span-2" />
          <Tile pic={photos.room} title="Classrooms" text="A settled place for daily lessons." className="md:col-span-2" />
          <Tile pic={photos.sports} title="Games" text="Time to move and play together." />
          <Tile pic={photos.drawing} title="Creativity" text="Drawing, making, trying." />
        </div>
        {facilities.length > 0 && (
          <ul className="mt-10 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">{facilities.map((f) => <Line key={f.id} icon={<School size={20} />} title={f.name} text={f.description} />)}</ul>
        )}
        <Link href="/facilities" className="btn-primary mt-10">Facilities<ArrowRight size={15} /></Link>
      </Section>

      {/* Why choose us */}
      <Section eyebrow="Why Al Mehdi" title="Why families choose us" center>
        <ul className="grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
          {why.map(([t, d], i) => { const Icon = icons[i % icons.length]; return <Line key={t} icon={<Icon size={20} />} title={t} text={d} />; })}
        </ul>
      </Section>

      {/* PEF and free education */}
      <section className="relative overflow-hidden bg-night text-white">
        <div aria-hidden className="pattern absolute inset-0 opacity-[0.06]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <Heading light eyebrow="Punjab Education Foundation" title="Education here is free of cost" text={pef.statement} />
            <ul className="mt-8 flex flex-wrap gap-3">
              {["No tuition fee", "No admission fee", "Free books"].map((x) => <li key={x} className="flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm font-semibold"><BadgeCheck size={16} className="text-gold" />{x}</li>)}
            </ul>
            <Link href="/admissions" className="btn-gold btn-lg mt-9">Admission information<ArrowRight size={16} /></Link>
          </div>
          <Photo pic={photos.books} position="15% center" className="reveal h-80 rounded-t-[14rem] rounded-b-3xl sm:h-[28rem]" />
        </div>
      </section>

      {/* Teachers */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:py-28 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <Heading eyebrow="Our people" title="Teachers who know their pupils" text="Good teaching begins with attention: noticing who is confident, who is stuck, and who needs a word of encouragement." />
          <Link href="/staff" className="btn-secondary mt-8">Meet the team<ArrowRight size={15} /></Link>
        </div>
        {staff.length ? (
          <ul className="grid grid-cols-2 gap-5 self-center sm:grid-cols-4">
            {staff.map((p) => (
              <li key={p.id} className="reveal text-center">
                <div className="arch relative flex aspect-[4/5] items-center justify-center overflow-hidden bg-brand-soft">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.photoId ? <img src={`/files/${p.photoId}`} alt="" loading="lazy" className="size-full object-cover" /> : <span className="font-display text-4xl text-brand">{p.name.split(" ").map((x) => x[0]).slice(0, 2).join("")}</span>}
                </div>
                <h3 className="mt-3 font-display text-lg">{p.name}</h3><p className="text-xs font-bold uppercase tracking-wider text-accent">{p.designation}</p>
              </li>
            ))}
          </ul>
        ) : <Photo pic={photos.teacher} className="reveal h-96 rounded-3xl" />}
      </section>

      {/* News and events */}
      {(news.length > 0 || events.length > 0) && (
        <Section tone="bg-surface2" eyebrow="Latest" title="News and events">
          <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
            <div className="grid content-start gap-5">
              {news.map((n, i) => (
                <Link key={n.id} href={`/news/${n.id}`} className={`reveal card group overflow-hidden transition hover:-translate-y-1 ${i === 0 ? "sm:grid sm:grid-cols-2" : ""}`}>
                  {i === 0 && <Photo pic={photos.activity} className="h-52 sm:h-full" />}
                  <div className="p-7">
                    <p className="text-xs font-bold uppercase tracking-wider text-accent">{fmtDateTime(n.publishAt)}</p>
                    <h3 className="mt-3 font-display text-2xl group-hover:text-brand">{n.title}</h3>
                    <p className="mt-2 line-clamp-3 text-sm text-muted">{n.body}</p>
                    <span className="link mt-4 inline-block text-sm">Read notice →</span>
                  </div>
                </Link>
              ))}
            </div>
            <ul className="grid content-start gap-4">
              {events.map((e) => (
                <li key={e.id} className="reveal card flex gap-5 p-5">
                  <p className="flex h-20 w-16 shrink-0 flex-col items-center justify-center rounded-t-full rounded-b-xl bg-night text-white">
                    <span className="font-display text-2xl leading-none">{e.startAt.toLocaleDateString("en-GB", { day: "numeric", timeZone: "Asia/Karachi" })}</span>
                    <span className="mt-1 text-[0.65rem] font-bold uppercase text-gold">{e.startAt.toLocaleDateString("en-GB", { month: "short", timeZone: "Asia/Karachi" })}</span>
                  </p>
                  <div><h3 className="font-display text-xl">{e.title}</h3><p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-teal"><CalendarDays size={13} />{fmtDateTime(e.startAt)}</p><p className="mt-2 line-clamp-2 text-sm text-muted">{e.description}</p></div>
                </li>
              ))}
              <li><Link href="/news" className="btn-primary">All news and events<ArrowRight size={15} /></Link></li>
            </ul>
          </div>
        </Section>
      )}

      {/* Gallery */}
      <Section eyebrow="Gallery" title="School life" text={gallery.length ? undefined : "Illustrative photographs. Our own pictures will appear here as the school publishes them."}>
        <div className="grid auto-rows-[11rem] grid-cols-2 gap-3 md:auto-rows-[14rem] md:grid-cols-4">
          {shots.slice(0, 5).map((s, i) => <Photo key={s.pic.src} pic={s.pic} sizes="(max-width:768px) 50vw, 25vw" className={`reveal rounded-2xl ${i === 0 ? "col-span-2 row-span-2" : ""}`} />)}
        </div>
        <Link href="/gallery" className="btn-secondary mt-9">Open the gallery<ArrowRight size={15} /></Link>
      </Section>

      {testimonials.length > 0 && (
        <Section tone="bg-surface2" eyebrow="Voices" title="What families say" center>
          <div className="grid gap-6 lg:grid-cols-3">{testimonials.map((t) => <figure key={t.id} className="reveal card p-8"><blockquote className="font-display text-xl italic">“{t.quote}”</blockquote><figcaption className="mt-5 text-sm text-muted"><strong className="text-ink">{t.name}</strong> · {t.relation}</figcaption></figure>)}</div>
        </Section>
      )}

      {/* Contact */}
      <section className="mx-auto max-w-7xl px-4 py-20">
        <div className="reveal grid overflow-hidden rounded-[2rem] border border-line bg-surface shadow-card lg:grid-cols-2">
          <div className="p-8 sm:p-14">
            <Heading eyebrow="Visit us" title="Come and see the school" text="Meet us, ask your questions, and see where your child would learn." />
            <p className="mt-6 font-semibold">{site.address}</p>
            {site.hours && <p className="mt-1 whitespace-pre-line text-sm text-muted">{site.hours}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/contact" className="btn-primary">Contact and location</Link>
              {site.phone && <a className="btn-secondary" href={`tel:${site.phone.replace(/[^\d+]/g, "")}`}>{site.phone}</a>}
            </div>
          </div>
          <Photo pic={photos.desk} className="min-h-72" />
        </div>
      </section>
    </>
  );
}
