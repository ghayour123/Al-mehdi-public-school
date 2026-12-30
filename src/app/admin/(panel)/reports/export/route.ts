import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { buildReport, REPORTS } from "@/lib/services/reports";
import { toPdf, toXlsx } from "@/lib/services/export";

export async function GET(req: Request) {
  await requirePermission("reports.view");
  const q = Object.fromEntries(new URL(req.url).searchParams);
  if (!Object.hasOwn(REPORTS, q.type)) return new Response("Unknown report", { status: 400 });
  const report = await buildReport(q.type, q);
  const pdf = q.format === "pdf";
  const body = pdf ? await toPdf(report) : await toXlsx(report);
  await audit("export", "Report", q.type, { format: pdf ? "pdf" : "xlsx", rows: report.rows.length });
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${q.type}-report.${pdf ? "pdf" : "xlsx"}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
