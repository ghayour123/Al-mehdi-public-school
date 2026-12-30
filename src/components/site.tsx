import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Clock, Mail, MapPin, Phone } from "lucide-react";
import { Drawer, NavLink, ThemeToggle } from "./client";
import { Logo } from "./logo";
import { Photo } from "./photo";
import { getContent } from "@/lib/content";
import { getPhotos, type Pic } from "@/lib/photos";
import { lines } from "@/lib/utils";

export const NAV = [["/", "Home"], ["/about", "About"], ["/academics", "Academics"], ["/facilities", "Facilities"], ["/admissions", "Admissions"], ["/staff", "Teachers"], ["/news", "News & Events"], ["/gallery", "Gallery"], ["/contact", "Contact"]] as const;
const tel = (p: string) => p.replace(/[^\d+]/g, "");

function Links({ vertical = false }: { vertical?: boolean }) {
  return (
    <nav aria-label="Website" className={vertical ? "grid gap-1" : "flex items-center"}>
      {NAV.map(([href, label]) => (
        <Link key={href} href={href}>
          <NavLink href={href} className={vertical ? "block rounded-xl px-4 py-3 text-base font-semibold hover:bg-surface2" : "nav-link block whitespace-nowrap px-2.5 py-2 text-[0.82rem] font-semibold text-ink/75 transition hover:text-ink"} active={vertical ? "bg-brand-soft text-brand" : "!text-ink"}>{label}</NavLink>
        </Link>
      ))}
    </nav>
  );
}

export async function SiteHeader() {
  const site = await getContent("site");
  return (
    <>
      <div className="no-print bg-night text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-x-6 px-4 py-2 text-xs font-medium sm:justify-between">
          <p><span className="text-gold">Free education · Free books</span><span className="hidden text-white/70 sm:inline"> · Affiliated with the Punjab Education Foundation</span></p>
          <p className="hidden items-center gap-5 text-white/80 sm:flex">
            {site.phone ? <a className="flex items-center gap-1.5 hover:text-white" href={`tel:${tel(site.phone)}`}><Phone size={12} />{site.phone}</a> : <span className="flex items-center gap-1.5"><MapPin size={12} />{site.address}</span>}
            <Link href="/news" className="hover:text-white">Notices</Link>
          </p>
        </div>
      </div>
      <header className="no-print sticky top-0 z-30 border-b border-line/80 bg-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" aria-label="Al Mehdi Public School, home" className="shrink-0"><Logo /></Link>
          <div className="hidden xl:block"><Links /></div>
          <div className="flex shrink-0 items-center gap-1.5">
            <ThemeToggle />
            <Link href="/login" className="btn-secondary btn-sm !hidden sm:!inline-flex">Portal login</Link>
            <Link href="/admissions#inquiry" className="btn-gold btn-sm !hidden sm:!inline-flex">Apply free</Link>
            <div className="xl:hidden [&>div]:!block">
              <Drawer>
                <Links vertical />
                <div className="mt-5 grid gap-2"><Link href="/admissions#inquiry" className="btn-gold">Apply free</Link><Link href="/login" className="btn-secondary">Portal login</Link></div>
              </Drawer>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}

export async function SiteFooter() {
  const [site, photos] = await Promise.all([getContent("site"), getPhotos()]);
  const stock = Object.values(photos).some((p) => p.stock);
  return (
    <footer className="no-print relative overflow-hidden bg-night text-white">
      <div aria-hidden className="pattern absolute inset-0 opacity-[0.04]" />
      <div className="relative mx-auto max-w-7xl px-4">
        <div className="flex flex-col items-start justify-between gap-6 border-b border-white/10 py-14 lg:flex-row lg:items-center">
          <h2 className="max-w-2xl font-display text-3xl leading-tight sm:text-4xl">Give your child a good start. <em className="text-gold">It costs your family nothing.</em></h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/admissions#inquiry" className="btn-gold btn-lg">Start an inquiry<ArrowRight size={16} /></Link>
            <Link href="/contact" className="btn-ghost btn-lg">Visit the school</Link>
          </div>
        </div>
        <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.3fr]">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/crest.png" alt="Al Mehdi Public School crest: Learn, Grow, Excel" loading="lazy" className="h-32 w-auto" />
            <p className="mt-4 font-display text-2xl">Al Mehdi Public School</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-gold">Free education · Brighter future</p>
            <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/65">A Punjab Education Foundation affiliated school. No tuition fees and free books, so that cost never keeps a child from learning.</p>
          </div>
          {[["The school", NAV.slice(1, 6)], ["Discover", [...NAV.slice(6), ["/login", "Portal login"], ["/admin/login", "Staff office"]]]].map(([h, list]) => (
            <div key={h as string}>
              <h3 className="mb-4 text-[0.7rem] font-bold uppercase tracking-[0.2em] text-gold">{h as string}</h3>
              <ul className="space-y-2.5 text-sm text-white/75">{(list as readonly (readonly [string, string])[]).map(([href, l]) => <li key={href}><Link className="transition hover:text-white" href={href}>{l}</Link></li>)}</ul>
            </div>
          ))}
          <div>
            <h3 className="mb-4 text-[0.7rem] font-bold uppercase tracking-[0.2em] text-gold">Reach us</h3>
            <ul className="space-y-3 text-sm text-white/75">
              <li className="flex gap-2.5"><MapPin size={16} className="mt-0.5 shrink-0 text-gold" />{site.address}</li>
              {[site.phone, site.phone2].filter(Boolean).map((p) => <li key={p} className="flex gap-2.5"><Phone size={16} className="mt-0.5 shrink-0 text-gold" /><a href={`tel:${tel(p)}`}>{p}</a></li>)}
              {site.email && <li className="flex gap-2.5"><Mail size={16} className="mt-0.5 shrink-0 text-gold" /><a href={`mailto:${site.email}`}>{site.email}</a></li>}
              {site.hours && <li className="flex gap-2.5"><Clock size={16} className="mt-0.5 shrink-0 text-gold" /><span>{lines(site.hours).map((h) => <span key={h} className="block">{h}</span>)}</span></li>}
            </ul>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-white/10 py-6 text-xs text-white/45">
          <p>© {new Date().getFullYear()} Al Mehdi Public School, Punjab, Pakistan</p>
          {stock && <p>Photographs are illustrative stock images and do not show our pupils or campus.</p>}
        </div>
      </div>
    </footer>
  );
}

export function PageHero({ eyebrow, title, text, pic, position, children }: { eyebrow: string; title: string; text?: string; pic?: Pic; position?: string; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-night text-white">
      <div aria-hidden className="pattern absolute inset-0 opacity-[0.05]" />
      <div className={`relative mx-auto grid max-w-7xl items-end gap-10 px-4 ${pic ? "pt-12 lg:grid-cols-[1.1fr_1fr] lg:pt-16" : "pt-16"}`}>
        <div className={`rise ${pic ? "pb-4 lg:pb-20" : "pb-16"}`}>
          <p className="eyebrow !text-gold">{eyebrow}</p>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.08] sm:text-[3.4rem]">{title}</h1>
          {text && <p className="mt-5 max-w-xl whitespace-pre-line text-base leading-relaxed text-white/75">{text}</p>}
          {children && <div className="mt-7 flex flex-wrap gap-3">{children}</div>}
        </div>
        {pic && <Photo pic={pic} eager position={position} className="h-72 rounded-t-[10rem] sm:h-96 lg:ml-6 lg:h-[27rem] lg:rounded-t-[16rem]" />}
      </div>
      {pic && <div className="h-1.5 bg-gold" />}
    </section>
  );
}

export function Heading({ eyebrow, title, text, center, light }: { eyebrow?: string; title: string; text?: string; center?: boolean; light?: boolean }) {
  return (
    <div className={`reveal max-w-2xl ${center ? "mx-auto text-center" : ""}`}>
      {eyebrow && <p className={`eyebrow ${center ? "justify-center" : ""} ${light ? "!text-gold" : ""}`}>{eyebrow}</p>}
      <h2 className="mt-3 font-display text-3xl leading-[1.12] sm:text-[2.75rem]">{title}</h2>
      {text && <p className={`mt-4 whitespace-pre-line leading-relaxed ${light ? "text-white/75" : "text-muted"}`}>{text}</p>}
    </div>
  );
}

export function Section({ eyebrow, title, text, children, tone = "", id, center }: { eyebrow?: string; title?: string; text?: string; children?: ReactNode; tone?: string; id?: string; center?: boolean }) {
  return (
    <section id={id} className={`scroll-mt-24 ${tone}`}>
      <div className="mx-auto max-w-7xl px-4 py-16 sm:py-24">
        {title && <div className="mb-12"><Heading eyebrow={eyebrow} title={title} text={text} center={center} /></div>}
        {children}
      </div>
    </section>
  );
}

/** A numbered or iconed line item separated by rules, used instead of boxed cards. */
export function Line({ icon, title, text }: { icon: ReactNode; title: string; text?: string | null }) {
  return (
    <li className="reveal flex gap-5 border-t border-line py-6">
      <span className="icon-tile">{icon}</span>
      <div><h3 className="font-display text-xl">{title}</h3>{text && <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>}</div>
    </li>
  );
}

/** Photograph with a caption laid over its foot. */
export function Tile({ pic, title, text, className = "", position }: { pic: Pic; title: string; text?: string | null; className?: string; position?: string }) {
  return (
    <figure className={`reveal group relative overflow-hidden rounded-3xl ${className}`}>
      <Photo pic={pic} position={position} className="absolute inset-0" sizes="(max-width: 768px) 100vw, 40vw" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#070d24]/90 via-[#070d24]/25 to-transparent" />
      <figcaption className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-6">
        <h3 className="font-display text-2xl">{title}</h3>
        {text && <p className="mt-1 max-w-md text-sm text-white/80">{text}</p>}
      </figcaption>
    </figure>
  );
}
