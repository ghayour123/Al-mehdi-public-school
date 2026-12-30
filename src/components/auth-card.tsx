import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ThemeToggle } from "./client";
import { Logo } from "./logo";
import { Photo } from "./photo";
import { getPhotos } from "@/lib/photos";

export async function AuthCard({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  const photos = await getPhotos();
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-night text-white lg:flex lg:flex-col lg:items-center lg:justify-end lg:px-14 lg:pt-14">
        <div aria-hidden className="pattern absolute inset-0 opacity-[0.05]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/crest.png" alt="" className="relative mb-6 h-28 w-auto" />
        <p className="relative max-w-md text-center font-display text-4xl leading-tight">Learning that costs a family nothing, <em className="text-gold">and means everything.</em></p>
        <Photo pic={photos.classroom} eager sizes="50vw" className="arch relative mt-10 h-[48dvh] w-full max-w-lg !rounded-b-none" />
      </aside>
      <div className="relative flex items-center justify-center px-4 py-16">
        <Link href="/" className="absolute left-4 top-4 flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={15} />Website</Link>
        <div className="absolute right-4 top-3"><ThemeToggle /></div>
        <div className="rise w-full max-w-sm">
          <Link href="/"><Logo /></Link>
          <h1 className="mt-8 font-display text-4xl">{title}</h1>
          {text && <p className="mb-7 mt-2 text-sm text-muted">{text}</p>}
          {children}
        </div>
      </div>
    </main>
  );
}
