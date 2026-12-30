import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { announcementsWhere } from "@/lib/services/scope";
import { PageHero } from "@/components/site";
import { fmtDateTime } from "@/lib/utils";

export default async function Article({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = await db.announcement.findFirst({ where: { ...(await announcementsWhere(null)), id } });
  if (!n) notFound();
  return (
    <>
      <PageHero eyebrow={fmtDateTime(n.publishAt)} title={n.title} />
      <div className="mx-auto max-w-3xl px-4 py-16">
        <article className="whitespace-pre-line font-display text-xl leading-relaxed">{n.body}</article>
        <Link href="/news" className="btn-secondary mt-10">← All news</Link>
      </div>
    </>
  );
}
