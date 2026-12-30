import Link from "next/link";
import { ArrowRight, BadgeCheck, FileText, Search } from "lucide-react";
import { db } from "@/lib/db";
import { getContent } from "@/lib/content";
import { getPhotos } from "@/lib/photos";
import { Heading, PageHero, Section } from "@/components/site";
import { Photo } from "@/components/photo";
import { ActionForm } from "@/components/client";
import { Field, Select } from "@/components/ui";
import { inquiryStatus, submitInquiry } from "@/app/actions/site";
import { lines, today } from "@/lib/utils";

export const metadata = { title: "Admissions" };
export default async function Admissions() {
  const [a, classes, photos] = await Promise.all([getContent("admissions"), db.schoolClass.findMany({ orderBy: { sortOrder: "asc" } }), getPhotos()]);
  return (
    <>
      <PageHero eyebrow="Admissions" title="Join us, free of cost" text={a.intro} pic={photos.uniform} position="center 18%">
        <Link href="#inquiry" className="btn-gold btn-lg">Start an inquiry<ArrowRight size={16} /></Link>
      </PageHero>
      {a.announcement && <div className="bg-accent-soft"><p className="mx-auto max-w-7xl whitespace-pre-line px-4 py-5 text-center font-semibold">{a.announcement}</p></div>}
      <Section eyebrow="How it works" title="From inquiry to first day">
        <ol className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {lines(a.process).map((x, i) => (
            <li key={x} className="reveal relative border-t-2 border-gold pt-7">
              <span className="absolute -top-5 left-0 flex size-10 items-center justify-center rounded-full bg-night font-display text-lg text-gold">{i + 1}</span>
              <p className="font-display text-xl leading-snug">{x}</p>
            </li>
          ))}
        </ol>
      </Section>
      <section className="bg-surface2">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-20 lg:grid-cols-[1fr_1fr_0.9fr]">
          <div className="reveal card p-8"><span className="icon-tile"><BadgeCheck size={22} /></span><h2 className="mt-5 font-display text-2xl">Eligibility</h2><p className="mt-3 whitespace-pre-line leading-relaxed text-muted">{a.eligibility}</p></div>
          <div className="reveal card p-8"><span className="icon-tile"><FileText size={22} /></span><h2 className="mt-5 font-display text-2xl">Required documents</h2><ul className="mt-3">{lines(a.documents).map((x) => <li key={x} className="border-t border-line py-2.5 text-muted">{x}</li>)}</ul></div>
          <Photo pic={photos.lesson} sizes="30vw" className="reveal min-h-72 rounded-3xl" />
        </div>
      </section>
      <Section id="inquiry" eyebrow="Apply" title="Admission inquiry" text="This is not a final admission. The office will contact you to arrange the next step.">
        <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
          <div className="card p-6 sm:p-9">
            <ActionForm action={submitInquiry} submit="Send inquiry" submitClass="btn-gold btn-lg" reset className="grid gap-4 sm:grid-cols-2">
              <Field label="Child's name" name="childName" required />
              <Field label="Date of birth" name="dob" type="date" max={today()} required />
              {classes.length ? <Select name="classSought" label="Class sought *" required all="— Select —" options={[...classes.map((c) => ({ value: c.name, label: c.name })), { value: "Not sure", label: "Not sure" }]} /> : <Field label="Class sought" name="classSought" required />}
              <Field label="Parent / guardian name" name="guardianName" required />
              <Field label="Phone number" name="phone" type="tel" required className="sm:col-span-2" />
              <label className="block sm:col-span-2"><span className="label">Message (optional)</span><textarea name="message" rows={3} maxLength={1000} className="input" /></label>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
              <p className="text-xs text-muted sm:col-span-2">We use these details only to contact you about admission.</p>
            </ActionForm>
          </div>
          <div className="rounded-3xl bg-night p-6 text-white sm:p-9 [&_.label]:text-white/70 [&_.input]:text-ink">
            <Search className="text-gold" />
            <h3 className="mb-5 mt-4 font-display text-2xl">Check your inquiry status</h3>
            <ActionForm action={inquiryStatus} submit="Check status" submitClass="btn-gold" className="grid gap-4">
              <Field label="Reference" name="reference" placeholder="AMQ-XXXXXX" required />
              <Field label="Phone number used" name="phone" type="tel" required />
            </ActionForm>
          </div>
        </div>
      </Section>
    </>
  );
}
