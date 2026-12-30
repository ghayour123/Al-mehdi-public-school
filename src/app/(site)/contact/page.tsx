import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getContent } from "@/lib/content";
import { getPhotos } from "@/lib/photos";
import { PageHero, Section } from "@/components/site";
import { ActionForm } from "@/components/client";
import { Field } from "@/components/ui";
import { submitContact } from "@/app/actions/site";

export const metadata = { title: "Contact us" };
export default async function Contact() {
  const [s, photos] = await Promise.all([getContent("site"), getPhotos()]);
  const tel = (p: string) => p.replace(/[^\d+]/g, "");
  const rows = [
    { icon: MapPin, label: "Address", value: s.address },
    { icon: Phone, label: "Phone", value: [s.phone, s.phone2].filter(Boolean).join(", "), href: s.phone && `tel:${tel(s.phone)}` },
    { icon: MessageCircle, label: "WhatsApp", value: s.whatsapp, href: s.whatsapp && `https://wa.me/${s.whatsapp.replace(/\D/g, "")}` },
    { icon: Mail, label: "Email", value: s.email, href: s.email && `mailto:${s.email}` },
    { icon: Clock, label: "Working hours", value: s.hours },
  ].filter((r) => r.value);
  return (
    <>
      <PageHero eyebrow="Contact" title="We are glad to hear from you" text="Visit the school office, or leave us a message and we will get back to you." pic={photos.desk} />
      <Section>
        <div className="grid items-start gap-10 lg:grid-cols-[2fr_3fr]">
          <div>
            <h2 className="font-display text-3xl">Find us</h2>
            <ul className="mt-6">
              {rows.map((r) => <li key={r.label} className="flex gap-4 border-t border-line py-5"><span className="icon-tile"><r.icon size={20} /></span><div><p className="label !mb-0.5">{r.label}</p>{r.href ? <a href={r.href} className="link text-lg">{r.value}</a> : <p className="whitespace-pre-line text-lg font-medium">{r.value}</p>}</div></li>)}
            </ul>
            {!s.phone && <p className="border-t border-line pt-5 text-sm text-muted">Phone numbers will be published here. Meanwhile, please use the form.</p>}
          </div>
          <div className="card p-6 sm:p-9">
            <h2 className="mb-5 font-display text-2xl">Send a message</h2>
            <ActionForm action={submitContact} submit="Send message" submitClass="btn-gold btn-lg" reset className="grid gap-4 sm:grid-cols-2">
              <Field label="Your name" name="name" required />
              <Field label="Phone" name="phone" type="tel" required />
              <Field label="Email (optional)" name="email" type="email" className="sm:col-span-2" />
              <label className="block sm:col-span-2"><span className="label">Message *</span><textarea name="message" required rows={5} maxLength={2000} className="input" /></label>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            </ActionForm>
          </div>
        </div>
        {s.mapQuery && <iframe title="School location on Google Maps" loading="lazy" className="mt-12 h-[28rem] w-full rounded-[2rem] border border-line" src={`https://www.google.com/maps?q=${encodeURIComponent(s.mapQuery)}&output=embed`} />}
      </Section>
    </>
  );
}
