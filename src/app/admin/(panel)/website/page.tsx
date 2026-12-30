import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { CONTENT, getContent, type ContentKey } from "@/lib/content";
import { Card, PageHeader } from "@/components/ui";
import { ActionForm } from "@/components/client";
import { saveContent, saveSitePhoto } from "@/app/actions/site";
import { Photo } from "@/components/photo";
import { getPhotos, PHOTO_SLOTS, type Slot } from "@/lib/photos";
import { str, type SearchParams } from "@/lib/utils";

export const metadata = { title: "Website content" };
export default async function Website({ searchParams }: { searchParams: SearchParams }) {
  await requirePermission("website.manage");
  const requested = str((await searchParams).section);
  const slot = str((await searchParams).photo);
  const key = (Object.hasOwn(CONTENT, requested) ? requested : "site") as ContentKey;
  const values = (await getContent(key)) as Record<string, string>;
  const fields = CONTENT[key].fields as Record<string, { label: string; long?: boolean; hint?: string }>;
  const photos = await getPhotos();
  const chosen = (Object.hasOwn(PHOTO_SLOTS, slot) ? slot : "hero") as Slot;
  return (
    <>
      <PageHeader title="Website content" text="Staff profiles, news, events, gallery and facilities are managed from their own menu items.">
        <Link className="btn-secondary" href="/" target="_blank">View website</Link>
      </PageHeader>
      <nav className="mb-4 flex flex-wrap gap-2">{Object.entries(CONTENT).map(([k, v]) => <Link key={k} href={`?section=${k}`} className={k === key ? "btn-primary btn-sm" : "btn-secondary btn-sm"}>{v.title}</Link>)}</nav>
      {key === "home" && (
        <Card title="Website photos" className="mb-6">
          <p className="mb-4 text-sm text-muted">Pick a photo position, then upload a real school picture for it. Positions without one show an illustrative stock photo.</p>
          <ul className="mb-5 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {Object.entries(PHOTO_SLOTS).map(([k, v]) => (
              <li key={k}>
                <Link href={`?section=home&photo=${k}`} scroll={false} aria-current={k === chosen ? "true" : undefined} className={`block rounded-2xl p-1 ${k === chosen ? "bg-gold" : "hover:bg-surface2"}`}>
                  <Photo pic={photos[k as Slot]} sizes="160px" className="h-20 rounded-xl" />
                  <span className={`mt-1 block px-1 text-xs font-semibold ${k === chosen ? "text-on-gold" : ""}`}>{v.label}{photos[k as Slot].stock ? "" : " ✓"}</span>
                </Link>
              </li>
            ))}
          </ul>
          <ActionForm key={chosen} action={saveSitePhoto.bind(null, chosen)} submit="Update photo" reset className="grid max-w-md gap-3">
            <label className="block"><span className="label">New picture for “{PHOTO_SLOTS[chosen].label}”</span><input type="file" name="image" accept="image/jpeg,image/png,image/webp" className="input" /></label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="remove" />Remove our photo and show the stock photo</label>
          </ActionForm>
        </Card>
      )}
      <Card title={CONTENT[key].title}>
        <ActionForm key={key} action={saveContent.bind(null, key)} submit="Publish changes" className="grid gap-4">
          {Object.entries(fields).map(([name, f]) => (
            <label key={name} className="block">
              <span className="label">{f.label}</span>
              {f.long ? <textarea name={name} defaultValue={values[name]} rows={5} className="input" /> : <input name={name} defaultValue={values[name]} className="input" />}
              {f.hint && <span className="mt-1 block text-xs text-muted">{f.hint}</span>}
            </label>
          ))}
        </ActionForm>
      </Card>
    </>
  );
}
