/** Pieces shared by the teacher, student and parent home screens. Callers authorize the ids they pass in. */
import { db } from "@/lib/db";
import { sectionResults } from "@/lib/services/exams";
import { today, WEEKDAYS } from "@/lib/utils";

export const weekdayToday = () => new Date(`${today()}T00:00:00Z`).getUTCDay();

export function Welcome({ eyebrow, name, text, children }: { eyebrow: string; name: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="relative mb-6 overflow-hidden rounded-3xl bg-night p-6 text-white sm:p-9">
      <div aria-hidden className="pattern absolute inset-0 opacity-[0.06]" />
      <div aria-hidden className="arch absolute -bottom-6 right-8 hidden h-52 w-40 border-2 border-gold/50 sm:block" />
      <div aria-hidden className="arch absolute -bottom-6 right-16 hidden h-40 w-24 border-2 border-gold/30 sm:block" />
      <div className="relative max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-gold">{eyebrow}</p>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl">Welcome, {name}</h1>
        {text && <p className="mt-2 text-white/70">{text}</p>}
        {children && <div className="mt-5 flex flex-wrap gap-2">{children}</div>}
      </div>
    </div>
  );
}

/** Today's lessons as a timeline, for a section (family) or a teacher. */
export async function TodayLessons({ sectionId, staffId }: { sectionId?: string; staffId?: string }) {
  const day = weekdayToday();
  const lessons = await db.timetableEntry.findMany({
    where: { weekday: day, session: { isCurrent: true }, ...(sectionId ? { sectionId } : { staffId: staffId ?? "-" }) },
    include: { period: true, subject: true, staff: true, section: { include: { class: true } } },
    orderBy: { period: { sortOrder: "asc" } },
  });
  if (!lessons.length) return <p className="rounded-2xl bg-surface2 px-4 py-6 text-center text-sm text-muted">No lessons on the timetable for {day ? WEEKDAYS[day - 1] : "Sunday"}.</p>;
  return (
    <ol className="space-y-3">
      {lessons.map((l) => (
        <li key={l.id} className="flex gap-4">
          <p className="w-14 shrink-0 pt-2 text-right text-xs font-bold tabular-nums text-muted">{l.period.startTime}<span className="block font-medium">{l.period.endTime}</span></p>
          <div className="min-w-0 flex-1 rounded-2xl border-l-4 border-teal bg-teal-soft/60 px-4 py-2.5">
            <p className="font-display text-lg leading-tight">{l.subject.name}</p>
            <p className="text-xs text-muted">{sectionId ? l.staff.name : `${l.section.class.name} ${l.section.name}`} · {l.period.name}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The newest published result for one enrollment, or null. */
export async function latestResult(enrollment: { id: string; sectionId: string }) {
  const exams = await db.exam.findMany({ where: { published: true, papers: { some: { sectionId: enrollment.sectionId } } }, orderBy: { startDate: "desc" }, take: 3 });
  for (const exam of exams) {
    const row = (await sectionResults(exam.id, enrollment.sectionId))?.rows.find((r) => r.enrollment.id === enrollment.id);
    if (row && row.subjects.some((s) => s.obtained !== null)) return { exam, row };
  }
  return null;
}
