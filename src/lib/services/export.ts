import "server-only";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { fmtDateTime } from "../utils";
import type { Report } from "./reports";

export async function toXlsx(r: Report) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(r.title.replace(/[\\/*?:[\]]/g, " ").slice(0, 31));
  if (!r.columns.length) {
    ws.addRow(["No data. Choose the report filters first."]);
    return new Uint8Array(await wb.xlsx.writeBuffer());
  }
  ws.addRow(r.columns).font = { bold: true };
  r.rows.forEach((row) => ws.addRow(row));
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.columns.forEach((c, i) => { c.width = Math.min(40, Math.max(10, ...[r.columns[i], ...r.rows.slice(0, 200).map((x) => x[i])].map((v) => String(v ?? "").length + 2))); });
  return new Uint8Array(await wb.xlsx.writeBuffer());
}

/** Landscape A4 table with repeating headings. Standard PDF fonts cover Latin text only (not Urdu). */
export function toPdf(r: Report) {
  return new Promise<Uint8Array>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 30, bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(new Uint8Array(Buffer.concat(chunks))));
    doc.on("error", reject);
    doc.font("Helvetica-Bold").fontSize(15).text("Al Mehdi Public School");
    doc.font("Helvetica").fontSize(10).text(`${r.title} · generated ${fmtDateTime(new Date())}`).moveDown(0.6);
    const width = doc.page.width - 60;
    const weights = r.columns.map((c, i) => Math.min(28, Math.max(5, c.length, ...r.rows.slice(0, 100).map((x) => String(x[i] ?? "").length))));
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    const widths = weights.map((w) => (w / total) * width);
    const size = r.columns.length > 10 ? 7 : 8.5;
    const line = (cells: (string | number)[], bold: boolean) => {
      doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size);
      const h = Math.max(...cells.map((c, i) => doc.heightOfString(String(c ?? ""), { width: widths[i] - 6 }))) + 6;
      if (doc.y + h > doc.page.height - 35) {
        doc.addPage();
        if (!bold) line(r.columns, true);
        doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size);
      }
      const y = doc.y;
      let x = 30;
      cells.forEach((c, i) => { doc.text(String(c ?? ""), x + 3, y + 3, { width: widths[i] - 6 }); x += widths[i]; });
      doc.moveTo(30, y + h).lineTo(30 + width, y + h).strokeColor("#bbbbbb").stroke();
      doc.x = 30;
      doc.y = y + h;
    };
    if (r.columns.length) { line(r.columns, true); r.rows.forEach((row) => line(row, false)); }
    if (!r.rows.length) doc.text("No records.");
    doc.end();
  });
}
