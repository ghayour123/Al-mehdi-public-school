import "server-only";
import { Readable } from "node:stream";
import ExcelJS from "exceljs";
import { db } from "../db";
import { UserError } from "../errors";
import { ymd } from "../utils";
import { admitStudent, guardianSchema, studentSchema } from "./students";
import { errorMessage } from "../action";

export const IMPORT_HEADERS = [
  "Admission No", "Name", "Father Name", "Gender", "Date of Birth", "B-Form", "Admission Date", "Class", "Section", "Roll No",
  "Guardian Name", "Guardian Relation", "Guardian Phone", "Guardian CNIC", "Address",
];

async function readRows(file: File) {
  const wb = new ExcelJS.Workbook();
  const bytes = Buffer.from(await file.arrayBuffer());
  let sheet: ExcelJS.Worksheet | undefined;
  if (file.name.toLowerCase().endsWith(".csv")) sheet = await wb.csv.read(Readable.from(bytes), { map: (v: string) => v });
  else {
    await wb.xlsx.load(bytes as unknown as ExcelJS.Buffer);
    sheet = wb.worksheets[0];
  }
  if (!sheet) throw new UserError("The file has no sheet.");
  const cell = (row: ExcelJS.Row, i: number) => {
    const v = row.getCell(i).value;
    return v instanceof Date ? ymd(v) : String(row.getCell(i).text ?? "").trim();
  };
  const header = IMPORT_HEADERS.map((_, i) => cell(sheet!.getRow(1), i + 1).toLowerCase());
  if (IMPORT_HEADERS.some((h, i) => header[i] !== h.toLowerCase())) throw new UserError("Column headings do not match the template. Download the template and use it.");
  const rows: { line: number; v: Record<string, string> }[] = [];
  sheet.eachRow((row, line) => {
    if (line === 1) return;
    const v = Object.fromEntries(IMPORT_HEADERS.map((h, i) => [h, cell(row, i + 1)]));
    if (Object.values(v).some(Boolean)) rows.push({ line, v });
  });
  if (!rows.length) throw new UserError("The file has no student rows.");
  if (rows.length > 1000) throw new UserError("Import at most 1000 students at a time.");
  return rows;
}

/** All rows are imported, or none: any error rolls the whole file back. */
export async function importStudents(file: File, byName: string) {
  if (file.size > 5 * 1024 * 1024) throw new UserError("The file is too large (5 MB limit).");
  const rows = await readRows(file);
  const sections = await db.section.findMany({ where: { session: { isCurrent: true } }, include: { class: true } });
  const errors: string[] = [];
  const parsed = rows.map(({ line, v }) => {
    try {
      const section = sections.find((s) => s.class.name.toLowerCase() === v["Class"].toLowerCase() && s.name.toLowerCase() === v["Section"].toLowerCase());
      if (!section) throw new UserError(`No section "${v["Class"]} ${v["Section"]}" in the current session.`);
      return {
        line,
        sectionId: section.id,
        rollNo: v["Roll No"],
        student: studentSchema.parse({
          admissionNo: v["Admission No"], name: v["Name"], fatherName: v["Father Name"], gender: v["Gender"].toUpperCase(),
          dob: v["Date of Birth"], bForm: v["B-Form"], admissionDate: v["Admission Date"], address: v["Address"],
        }),
        guardian: guardianSchema.parse({ name: v["Guardian Name"], relation: v["Guardian Relation"] || "Father", phone: v["Guardian Phone"], cnic: v["Guardian CNIC"] }),
      };
    } catch (e) {
      errors.push(`Row ${line}: ${errorMessage(e)}`);
      return null;
    }
  });
  if (errors.length) throw new UserError(`Nothing imported. ${errors.slice(0, 8).join(" | ")}${errors.length > 8 ? ` …and ${errors.length - 8} more` : ""}`);
  await db.$transaction(async (tx) => {
    for (const p of parsed) {
      try {
        await admitStudent(tx, p!, byName);
      } catch (e) {
        throw new UserError(`Nothing imported. Row ${p!.line}: ${errorMessage(e)}`);
      }
    }
  }, { timeout: 120_000 });
  return parsed.length;
}
