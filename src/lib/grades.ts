export type Band = { grade: string; minPercent: number; remark?: string | null };
export type Line = { max: number; pass: number; obtained: number | null; absent: boolean };

export function gradeFor(percent: number, bands: Band[]) {
  return [...bands].sort((a, b) => b.minPercent - a.minPercent).find((b) => percent >= b.minPercent) ?? null;
}

/** Totals for one student. `complete` is false while any paper has no mark; `passed` needs every paper passed. */
export function summarise(rows: Line[], bands: Band[]) {
  const complete = rows.length > 0 && rows.every((r) => r.obtained !== null);
  const max = rows.reduce((s, r) => s + r.max, 0);
  const obtained = rows.reduce((s, r) => s + (r.absent ? 0 : (r.obtained ?? 0)), 0);
  const percent = max ? Math.round((obtained / max) * 10000) / 100 : 0;
  const band = complete ? gradeFor(percent, bands) : null;
  const passed = complete && rows.every((r) => !r.absent && (r.obtained ?? 0) >= r.pass);
  return { complete, max, obtained, percent, grade: band?.grade ?? "—", remark: band?.remark ?? "", passed };
}

/** Competition ranking (1,2,2,4) by percentage; incomplete results get no position. */
export function positions(results: { percent: number; complete: boolean }[]) {
  return results.map((r) => (r.complete ? 1 + results.filter((o) => o.complete && o.percent > r.percent).length : null));
}

export function parseBands(text: string): Band[] {
  const bands = text.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
    const [grade, min, remark] = l.split("|").map((p) => p.trim());
    const minPercent = Number(min);
    if (!grade || min === undefined || min === "" || !(minPercent >= 0 && minPercent <= 100)) throw new Error(`Invalid grade line: "${l}"`);
    return { grade, minPercent, remark: remark || null };
  });
  if (!bands.length || !bands.some((b) => b.minPercent === 0)) throw new Error("Include a grade that starts at 0.");
  if (new Set(bands.map((b) => b.grade)).size !== bands.length) throw new Error("Grade names must be different.");
  return bands;
}
