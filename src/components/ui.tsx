import Link from "next/link";
import { ChevronLeft, ChevronRight, Inbox, Search, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function PageHeader({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
        {text && <p className="mt-1.5 text-sm text-muted">{text}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl">{title}</h2>{action}
        </div>
      )}
      {children}
    </section>
  );
}

const ICON_TONES = { brand: "bg-brand-soft text-brand", teal: "bg-teal-soft text-teal", gold: "bg-accent-soft text-accent", bad: "bg-bad-soft text-bad" };
export function StatCard({ label, value, hint, icon: Icon, href, tone = "brand" }: { label: string; value: ReactNode; hint?: string; icon: LucideIcon; href?: string; tone?: keyof typeof ICON_TONES }) {
  const body = (
    <div className={`card group flex h-full items-start gap-4 p-4 sm:p-5 ${href ? "transition hover:-translate-y-0.5 hover:border-brand/40" : ""}`}>
      <span className={`hidden rounded-2xl p-3 sm:block ${ICON_TONES[tone]}`}><Icon size={20} aria-hidden /></span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted">{label}</p>
        <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

/** A percentage as a ring, with the figure printed in the middle. */
export function Ring({ value, size = 112, label }: { value: number | null; size?: number; label: string }) {
  const r = 42, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${value === null ? "no data" : `${value}%`}`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="11" />
        {!!value && <circle cx="50" cy="50" r={r} fill="none" stroke="var(--teal)" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${(Math.min(100, value) / 100) * c} ${c}`} />}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-bold tabular-nums" style={{ fontSize: size / 5 }}>{value === null ? "—" : `${value}%`}</span>
    </div>
  );
}

/** Single-series column chart over time. Hover or focus a column for its figures; the table below holds the same data. */
export function Columns({ data, max = 100, suffix = "" }: { data: { label: string; value: number; hint: string }[]; max?: number; suffix?: string }) {
  if (!data.length) return <EmptyState title="No data yet" />;
  return (
    <figure>
      <div className="flex h-52 gap-2">
        <div aria-hidden className="flex flex-col justify-between pb-6 text-right text-[11px] tabular-nums text-muted"><span>{max}{suffix}</span><span>{max / 2}{suffix}</span><span>0</span></div>
        <div className="relative flex min-w-0 flex-1 items-stretch gap-[2px] sm:gap-1.5">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-6 top-0 flex flex-col justify-between"><i className="border-t border-line/70" /><i className="border-t border-line/70" /><i className="border-t border-line" /></div>
          {data.map((d, i) => (
            <div key={d.label} tabIndex={0} aria-label={`${d.label}: ${d.value}${suffix}, ${d.hint}`} className="group relative flex min-w-0 flex-1 flex-col items-center outline-offset-2">
              <div className="relative flex w-full flex-1 items-end justify-center">
                <span className="relative block w-full max-w-7 rounded-t-[4px] bg-chart transition group-hover:brightness-125" style={{ height: `${Math.min(100, (d.value / max) * 100)}%` }}>
                  {i === data.length - 1 && <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-[11px] font-bold tabular-nums">{d.value}{suffix}</span>}
                </span>
                <span className="pointer-events-none absolute left-1/2 top-1 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-night px-2.5 py-1.5 text-xs font-semibold text-white shadow-card group-hover:block group-focus:block">{d.value}{suffix} · {d.hint}</span>
              </div>
              <span aria-hidden className="h-6 truncate pt-1.5 text-[10px] text-muted">{d.label.split(" ")[0]}</span>
            </div>
          ))}
        </div>
      </div>
      <details className="mt-2 text-xs text-muted">
        <summary className="cursor-pointer">Show as table</summary>
        <ul className="mt-2 grid grid-cols-2 gap-x-6 sm:grid-cols-3">{data.map((d) => <li key={d.label} className="flex justify-between border-b border-line/70 py-1"><span>{d.label}</span><span className="tabular-nums">{d.value}{suffix}</span></li>)}</ul>
      </details>
    </figure>
  );
}

export function Avatar({ name, photoId, className = "size-12 text-base" }: { name: string; photoId?: string | null; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (photoId) return <img src={`/files/${photoId}`} alt={`Photograph of ${name}`} className={`shrink-0 rounded-full object-cover ${className}`} />;
  return <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand ${className}`}>{name.replace(/^Demo /, "").split(" ").map((p) => p[0]).filter((c) => /\p{L}/u.test(c ?? "")).slice(0, 2).join("").toUpperCase()}</span>;
}

/** Banner at the top of a person's record. */
export function ProfileHeader({ name, text, photoId, children }: { name: string; text?: string; photoId?: string | null; children?: ReactNode }) {
  return (
    <div className="card mb-6 overflow-hidden">
      <div className="pattern h-20 bg-night sm:h-24" style={{ backgroundBlendMode: "soft-light" }} />
      <div className="flex flex-wrap items-end gap-4 px-5 pb-5 sm:px-7">
        <Avatar name={name} photoId={photoId} className="-mt-10 size-24 text-2xl ring-4 ring-surface" />
        <div className="min-w-0 flex-1 pt-3"><h1 className="font-display text-3xl">{name}</h1>{text && <p className="text-sm text-muted">{text}</p>}</div>
        {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="arch mb-3 flex h-16 w-14 items-center justify-center bg-brand-soft text-brand"><Inbox size={24} aria-hidden /></span>
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-md text-sm text-muted">{text}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

const TONES = {
  good: "bg-good-soft text-good", bad: "bg-bad-soft text-bad", warn: "bg-warn-soft text-warn", brand: "bg-brand-soft text-brand", plain: "bg-surface2 text-muted",
};
export function toneFor(v: string): keyof typeof TONES {
  if (["ACTIVE", "PRESENT", "VERIFIED", "ADMITTED", "Active", "Published", "Pass", "ACCEPTED"].includes(v)) return "good";
  if (["ABSENT", "ISSUE", "REJECTED", "Fail", "Inactive", "WITHDRAWN", "Low stock"].includes(v)) return "bad";
  if (["LEAVE", "LATE", "PENDING", "NEW", "Draft", "Incomplete"].includes(v)) return "warn";
  return "plain";
}
export function Badge({ children, tone }: { children: string; tone?: keyof typeof TONES }) {
  const label = children === children.toUpperCase() && children.length > 2 ? children[0] + children.slice(1).toLowerCase().replace(/_/g, " ") : children;
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONES[tone ?? toneFor(children)]}`}>{label}</span>;
}

export type Column<T> = { label: string; render: (row: T) => ReactNode };
export function DataTable<T extends { id: string }>({ columns, rows, empty = "Nothing here yet", emptyText }: { columns: Column<T>[]; rows: T[]; empty?: string; emptyText?: string }) {
  if (!rows.length) return <EmptyState title={empty} text={emptyText} />;
  return (
    <div className="overflow-x-auto">
      <table className="table stack">
        <thead><tr>{columns.map((c) => <th key={c.label}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => <tr key={r.id}>{columns.map((c) => <td key={c.label} data-label={c.label}>{c.render(r)}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export const PAGE_SIZE = 20;
export function Pagination({ page, total, params, size = PAGE_SIZE }: { page: number; total: number; params: Record<string, string | string[] | undefined>; size?: number }) {
  const pages = Math.max(1, Math.ceil(total / size));
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && v) q.set(k, v);
    q.set("page", String(p));
    return `?${q}`;
  };
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-muted">
      <span>{total} record{total === 1 ? "" : "s"}</span>
      {pages > 1 && (
        <span className="flex items-center gap-2">
          {page > 1 && <Link className="btn-secondary btn-sm" href={href(page - 1)} aria-label="Previous page"><ChevronLeft size={14} /></Link>}
          Page {page} of {pages}
          {page < pages && <Link className="btn-secondary btn-sm" href={href(page + 1)} aria-label="Next page"><ChevronRight size={14} /></Link>}
        </span>
      )}
    </div>
  );
}

/** GET form: filters live in the URL so lists are shareable and work without JavaScript. */
export function Filters({ q, searchLabel = "Search…", children, search = true }: { q?: string; searchLabel?: string; children?: ReactNode; search?: boolean }) {
  return (
    <form className="no-print flex flex-wrap items-end gap-3 border-b border-line p-4">
      {search && (
        <label className="relative min-w-52 flex-1">
          <span className="sr-only">Search</span>
          <Search size={15} className="absolute left-3 top-3.5 text-muted" aria-hidden />
          <input name="q" defaultValue={q} placeholder={searchLabel} className="input pl-9" />
        </label>
      )}
      {children}
      <button className="btn-secondary">Apply</button>
    </form>
  );
}

export function Select({ name, label, options, defaultValue, all, required }: {
  name: string; label: string; options: { value: string; label: string }[]; defaultValue?: string; all?: string; required?: boolean;
}) {
  return (
    <label className="min-w-36">
      <span className="label">{label}</span>
      <select name={name} defaultValue={defaultValue ?? ""} className="input" required={required}>
        {all !== undefined && <option value="">{all}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function Field({ label, name, type = "text", defaultValue, required, hint, className = "", ...rest }: {
  label: string; name: string; hint?: string; className?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}{required && <span className="text-bad"> *</span>}</span>
      <input name={name} type={type} defaultValue={defaultValue} required={required} className="input" {...rest} />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Info({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k}><dt className="label">{k}</dt><dd className="text-sm break-words">{v || "—"}</dd></div>
      ))}
    </dl>
  );
}

/** Single-series bar chart. Values are printed, so it reads without hovering. */
export function Bars({ data, max, suffix = "" }: { data: { label: string; value: number; hint?: string }[]; max?: number; suffix?: string }) {
  if (!data.length) return <EmptyState title="No data yet" />;
  const top = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label} title={d.hint ?? `${d.label}: ${d.value}${suffix}`} className="group grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-3 text-sm">
          <span className="truncate text-muted">{d.label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-surface2">
            <span className="block h-full rounded-full bg-chart transition group-hover:brightness-125" style={{ width: `${Math.min(100, (d.value / top) * 100)}%` }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{d.value}{suffix}</span>
        </li>
      ))}
    </ul>
  );
}
