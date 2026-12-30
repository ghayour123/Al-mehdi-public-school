import ExcelJS from "exceljs";
import { requirePermission } from "@/lib/auth";
import { IMPORT_HEADERS } from "@/lib/services/import";

export async function GET() {
  await requirePermission("students.manage");
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Students");
  ws.addRow(IMPORT_HEADERS).font = { bold: true };
  ws.columns.forEach((c) => { c.width = 18; c.numFmt = "@"; });
  return new Response(new Uint8Array(await wb.xlsx.writeBuffer()), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="student-import-template.xlsx"' },
  });
}
