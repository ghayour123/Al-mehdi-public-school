export const TZ = "Asia/Karachi";
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Today's date in Pakistan as YYYY-MM-DD. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
export const toDate = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
export const ymd = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
export const isYmd = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));

/** For @db.Date values (stored as UTC midnight). */
export const fmtDate = (d?: Date | null) =>
  d ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d) : "—";
/** For timestamps, shown in Pakistan time. */
export const fmtDateTime = (d?: Date | null) =>
  d ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: TZ }).format(d) : "—";
/** Value for <input type="datetime-local">, in Pakistan time (UTC+5, no daylight saving). */
export const toLocalInput = (d?: Date | null) => (d ? new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 16) : "");
export const fromLocalInput = (s: string) => new Date(`${s}:00+05:00`);

export const title = (s: string) => s.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
export const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);
export const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
export const pageOf = (v: unknown) => Math.max(1, parseInt(String(v ?? "1"), 10) || 1);
export const str = (v: unknown) => (typeof v === "string" ? v : Array.isArray(v) ? String(v[0]) : "");
export type SearchParams = Promise<Record<string, string | string[] | undefined>>;
