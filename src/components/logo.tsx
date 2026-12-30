/** The school crest beside its name. The name is live text so it stays sharp and readable on any background. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/crest.png" alt="" width={63} height={48} className="h-12 w-auto shrink-0" />
      <span className="leading-none">
        <span className={`block whitespace-nowrap font-display text-xl font-semibold ${light ? "text-white" : "text-ink"}`}>Al Mehdi</span>
        <span className={`mt-1 block whitespace-nowrap text-[9.5px] font-bold uppercase tracking-[0.24em] ${light ? "text-gold" : "text-accent"}`}>Public School</span>
      </span>
    </span>
  );
}
