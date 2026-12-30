import "server-only";
import type { ReactNode } from "react";
import { db } from "./db";
import type { Permission } from "./permissions";
import { Badge } from "@/components/ui";
import { fmtDate, fmtDateTime, title, toLocalInput, ymd } from "./utils";
import { parseBands } from "./grades";
import { UserError } from "./errors";
import { STUDENT_COLUMNS } from "./report-columns";

export type Option = { value: string; label: string };
export type FieldDef = {
  name: string; label: string; required?: boolean; hint?: string; default?: string | number | boolean;
  type?: "text" | "textarea" | "number" | "date" | "datetime" | "time" | "select" | "multi" | "checkbox" | "image" | "file";
  options?: Option[] | (() => Promise<Option[]>); public?: boolean; wide?: boolean;
};
// Rows come from different Prisma models, so the config layer is deliberately loosely typed.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = any;
export type Resource = {
  title: string; singular: string; text?: string; permission: Permission; view?: Permission;
  model: keyof typeof db; fields: FieldDef[]; columns: { label: string; render: (r: Row) => ReactNode }[];
  include?: object; where?: object; search?: string[]; orderBy: object | object[]; noDelete?: boolean;
  fixed?: object;
  values?: (r: Row) => Record<string, unknown>;
  prepare?: (data: Row, existing: Row | null) => Promise<Row> | Row;
  after?: (saved: Row) => Promise<void>;
};

const opts = (rows: { id: string; name: string }[]) => rows.map((r) => ({ value: r.id, label: r.name }));
const classOptions = async () => opts(await db.schoolClass.findMany({ orderBy: { sortOrder: "asc" } }));
const subjectOptions = async () => opts(await db.subject.findMany({ orderBy: { name: "asc" } }));
const sessionOptions = async () => opts(await db.academicSession.findMany({ orderBy: { startDate: "desc" } }));
export const teacherOptions = async () => opts(await db.staff.findMany({ where: { type: "TEACHER", active: true }, orderBy: { name: "asc" } }));
const enumOptions = (...v: string[]) => v.map((x) => ({ value: x, label: title(x) }));
const name = (label = "Name"): FieldDef => ({ name: "name", label, required: true });
const col = (label: string, key: string) => ({ label, render: (r: Row) => r[key] ?? "—" });
const yesNo = (label: string, key: string, yes: string, no: string) => ({ label, render: (r: Row) => <Badge>{r[key] ? yes : no}</Badge> });

const staffResource = (type: "TEACHER" | "NON_TEACHING"): Resource => ({
  title: type === "TEACHER" ? "Teachers" : "Non-teaching staff",
  singular: type === "TEACHER" ? "teacher" : "staff member",
  permission: "staff.manage", view: "staff.view", model: "staff", noDelete: true,
  where: { type }, fixed: { type },
  search: ["name", "employeeNo", "phone", "designation"], orderBy: [{ active: "desc" }, { name: "asc" }],
  fields: [
    { name: "employeeNo", label: "Employee number", required: true }, name("Full name"),
    { name: "gender", label: "Gender", type: "select", required: true, options: enumOptions("MALE", "FEMALE") },
    { name: "designation", label: "Designation", required: true }, { name: "department", label: "Department" },
    { name: "qualification", label: "Qualifications" }, { name: "cnic", label: "CNIC" }, { name: "phone", label: "Phone" },
    { name: "email", label: "Email" }, { name: "joiningDate", label: "Joining date", type: "date" },
    { name: "leavingDate", label: "Leaving date", type: "date" }, { name: "address", label: "Address", wide: true },
    { name: "photoId", label: "Photograph", type: "image" },
    { name: "publicBio", label: "Public profile text", type: "textarea", wide: true },
    { name: "active", label: "Currently employed", type: "checkbox", default: true },
    { name: "showOnWebsite", label: "Show name, designation and photo on public website", type: "checkbox" },
  ],
  columns: [col("No", "employeeNo"), col("Name", "name"), col("Designation", "designation"), col("Phone", "phone"), yesNo("Status", "active", "Active", "Inactive")],
  after: async (s) => {
    if (!s.active && s.userId) {
      await db.user.update({ where: { id: s.userId }, data: { active: false } });
      await db.session.deleteMany({ where: { userId: s.userId } });
    }
  },
});

export const RESOURCES: Record<string, Resource> = {
  teachers: staffResource("TEACHER"),
  staff: staffResource("NON_TEACHING"),
  sessions: {
    title: "Academic sessions", singular: "session", permission: "classes.manage", model: "academicSession", orderBy: { startDate: "desc" },
    fields: [name("Name (e.g. 2026–27)"), { name: "startDate", label: "Starts", type: "date", required: true }, { name: "endDate", label: "Ends", type: "date", required: true }, { name: "isCurrent", label: "This is the current session", type: "checkbox" }],
    columns: [col("Session", "name"), { label: "Starts", render: (r) => fmtDate(r.startDate) }, { label: "Ends", render: (r) => fmtDate(r.endDate) }, { label: "Current", render: (r) => (r.isCurrent ? <Badge tone="good">Current</Badge> : "—") }],
    prepare: (d) => { if (d.endDate <= d.startDate) throw new UserError("End date must be after start date."); return d; },
    after: async (s) => { if (s.isCurrent) await db.academicSession.updateMany({ where: { id: { not: s.id } }, data: { isCurrent: false } }); },
  },
  classes: {
    title: "Classes", singular: "class", permission: "classes.manage", model: "schoolClass", orderBy: { sortOrder: "asc" }, include: { _count: { select: { sections: true } } }, search: ["name"],
    fields: [name("Class name"), { name: "sortOrder", label: "Order (lowest first)", type: "number", required: true, default: 1 }, { name: "description", label: "Public description", type: "textarea", wide: true }],
    columns: [col("Class", "name"), col("Order", "sortOrder"), { label: "Sections", render: (r) => r._count.sections }],
  },
  sections: {
    title: "Sections", singular: "section", permission: "classes.manage", model: "section",
    include: { class: true, session: true, classTeacher: true, _count: { select: { enrollments: { where: { status: "ACTIVE" } } } } },
    orderBy: [{ session: { startDate: "desc" } }, { class: { sortOrder: "asc" } }, { name: "asc" }], search: ["name"],
    fields: [
      { name: "sessionId", label: "Session", type: "select", required: true, options: sessionOptions },
      { name: "classId", label: "Class", type: "select", required: true, options: classOptions },
      name("Section name (e.g. A)"), { name: "classTeacherId", label: "Class teacher", type: "select", options: teacherOptions }, { name: "capacity", label: "Capacity", type: "number" },
    ],
    columns: [{ label: "Class", render: (r) => `${r.class.name} – ${r.name}` }, { label: "Session", render: (r) => r.session.name }, { label: "Class teacher", render: (r) => r.classTeacher?.name ?? "—" }, { label: "Students", render: (r) => r._count.enrollments }],
    prepare: (d, old) => { if (old && old.sessionId !== d.sessionId) throw new UserError("A section cannot move to another session. Create a new one."); return d; },
  },
  subjects: {
    title: "Subjects", singular: "subject", permission: "classes.manage", model: "subject", orderBy: { name: "asc" }, search: ["name", "code"],
    fields: [name(), { name: "code", label: "Short code", required: true }], columns: [col("Subject", "name"), col("Code", "code")],
  },
  periods: {
    title: "Timetable periods", singular: "period", permission: "timetable.manage", model: "period", orderBy: { sortOrder: "asc" },
    fields: [name("Name (e.g. Period 1)"), { name: "startTime", label: "Starts", type: "time", required: true }, { name: "endTime", label: "Ends", type: "time", required: true }, { name: "sortOrder", label: "Order", type: "number", required: true }, { name: "isBreak", label: "This is a break", type: "checkbox" }],
    columns: [col("Period", "name"), col("Starts", "startTime"), col("Ends", "endTime"), yesNo("Type", "isBreak", "Break", "Lesson")],
    prepare: (d) => { if (d.endTime <= d.startTime) throw new UserError("End time must be after start time."); return d; },
  },
  "exam-types": {
    title: "Examination types", singular: "exam type", permission: "exams.manage", model: "examType", orderBy: { name: "asc" },
    fields: [name()], columns: [col("Type", "name")],
  },
  examinations: {
    title: "Examinations", singular: "examination", text: "Create an exam, open it to add subject papers, then publish when marks are complete.", permission: "exams.manage", model: "exam",
    include: { type: true, session: true, _count: { select: { papers: true } } }, orderBy: { startDate: "desc" }, search: ["name"],
    fields: [
      name("Exam name"), { name: "typeId", label: "Type", type: "select", required: true, options: async () => opts(await db.examType.findMany()) },
      { name: "sessionId", label: "Session", type: "select", required: true, options: sessionOptions },
      { name: "gradeScaleId", label: "Grading rules", type: "select", required: true, options: async () => opts(await db.gradeScale.findMany({ orderBy: { isDefault: "desc" } })) },
      { name: "startDate", label: "Starts", type: "date", required: true }, { name: "endDate", label: "Ends", type: "date", required: true },
    ],
    columns: [col("Exam", "name"), { label: "Type", render: (r) => r.type.name }, { label: "Session", render: (r) => r.session.name }, { label: "Starts", render: (r) => fmtDate(r.startDate) }, { label: "Papers", render: (r) => r._count.papers }, yesNo("Results", "published", "Published", "Draft")],
    prepare: (d, old) => {
      if (d.endDate < d.startDate) throw new UserError("End date cannot be before start date.");
      if (old?._count.papers && old.sessionId !== d.sessionId) throw new UserError("Remove the papers before changing the session.");
      return d;
    },
  },
  grading: {
    title: "Grading rules", singular: "grading scale", text: "One line per grade: grade | minimum percentage | remark.", permission: "exams.manage", model: "gradeScale",
    include: { bands: { orderBy: { minPercent: "desc" } } }, orderBy: { name: "asc" },
    fields: [name("Scale name"), { name: "bands", label: "Grades", type: "textarea", required: true, wide: true, default: "A+ | 90 | Outstanding\nA | 80 | Excellent\nB | 70 | Very good\nC | 60 | Good\nD | 50 | Fair\nE | 40 | Needs improvement\nF | 0 | Not passed" }, { name: "isDefault", label: "Use by default", type: "checkbox" }],
    columns: [col("Scale", "name"), { label: "Grades", render: (r) => r.bands.map((b: Row) => `${b.grade} ≥${b.minPercent}%`).join(" · ") }, yesNo("Default", "isDefault", "Active", "No")],
    values: (r) => ({ ...r, bands: r.bands.map((b: Row) => `${b.grade} | ${b.minPercent} | ${b.remark ?? ""}`).join("\n") }),
    prepare: (d, old) => {
      let bands;
      try { bands = parseBands(d.bands); } catch (e) { throw new UserError((e as Error).message); }
      return { ...d, bands: old ? { deleteMany: {}, create: bands } : { create: bands } };
    },
    after: async (s) => { if (s.isDefault) await db.gradeScale.updateMany({ where: { id: { not: s.id } }, data: { isDefault: false } }); },
  },
  "inventory-categories": {
    title: "Inventory categories", singular: "category", permission: "inventory.manage", model: "inventoryCategory", orderBy: { name: "asc" },
    fields: [name()], columns: [col("Category", "name")],
  },
  inventory: {
    title: "Books & inventory", singular: "item", text: "Open an item to receive, issue or distribute stock.", permission: "inventory.manage", model: "inventoryItem",
    include: { category: true, class: true }, orderBy: { name: "asc" }, search: ["name"],
    fields: [
      name("Item / book title"), { name: "categoryId", label: "Category", type: "select", required: true, options: async () => opts(await db.inventoryCategory.findMany()) },
      { name: "isBook", label: "This is a textbook or book", type: "checkbox" }, { name: "classId", label: "For class", type: "select", options: classOptions },
      { name: "subjectId", label: "Subject", type: "select", options: subjectOptions }, { name: "unit", label: "Unit", required: true, default: "pcs" },
      { name: "lowStock", label: "Low-stock alert at", type: "number", required: true, default: 5 },
    ],
    columns: [col("Item", "name"), { label: "Category", render: (r) => r.category.name }, { label: "Class", render: (r) => r.class?.name ?? "—" }, { label: "In stock", render: (r) => `${r.quantity} ${r.unit}` }, { label: "Alert", render: (r) => (r.quantity <= r.lowStock ? <Badge>Low stock</Badge> : "") }],
  },
  announcements: {
    title: "Announcements", singular: "announcement", text: "Items for “Website and all portals” or “Public website” also appear as news. Future publish times are scheduled.", permission: "announcements.manage", model: "announcement",
    include: { class: true, _count: { select: { reads: true } } }, orderBy: { publishAt: "desc" }, search: ["title", "body"],
    fields: [
      { name: "title", label: "Title", required: true, wide: true }, { name: "body", label: "Message", type: "textarea", required: true, wide: true },
      { name: "audience", label: "Audience", type: "select", required: true, default: "ALL", options: [{ value: "ALL", label: "Website and all portals" }, { value: "PUBLIC", label: "Public website (news)" }, { value: "STAFF", label: "Staff" }, { value: "TEACHERS", label: "Teachers" }, { value: "STUDENTS", label: "Students" }, { value: "PARENTS", label: "Parents" }] },
      { name: "classId", label: "Only for class", type: "select", options: classOptions, hint: "Leave empty for everyone. Class notices never show on the public website." },
      { name: "publishAt", label: "Publish at", type: "datetime" }, { name: "expiresAt", label: "Expires at", type: "datetime" },
      { name: "published", label: "Published", type: "checkbox", default: true },
    ],
    columns: [col("Title", "title"), { label: "Audience", render: (r) => `${title(r.audience)}${r.class ? ` · ${r.class.name}` : ""}` }, { label: "Publish", render: (r) => fmtDateTime(r.publishAt) }, { label: "Read by", render: (r) => r._count.reads }, { label: "Status", render: (r) => <Badge>{!r.published ? "Draft" : r.publishAt > new Date() ? "Scheduled" : "Published"}</Badge> }],
    prepare: (d) => ({ ...d, publishAt: d.publishAt ?? new Date() }),
  },
  events: {
    title: "Events", singular: "event", permission: "website.manage", model: "event", orderBy: { startAt: "desc" }, search: ["title"],
    fields: [{ name: "title", label: "Title", required: true }, { name: "startAt", label: "Date and time", type: "datetime", required: true }, { name: "location", label: "Location" }, { name: "description", label: "Description", type: "textarea", required: true, wide: true }, { name: "imageId", label: "Image", type: "image", public: true }, { name: "published", label: "Published", type: "checkbox", default: true }],
    columns: [col("Event", "title"), { label: "When", render: (r) => fmtDateTime(r.startAt) }, col("Where", "location"), yesNo("Status", "published", "Published", "Draft")],
  },
  "gallery-categories": {
    title: "Gallery categories", singular: "category", permission: "website.manage", model: "galleryCategory", orderBy: { name: "asc" }, fields: [name()], columns: [col("Category", "name")],
  },
  gallery: {
    title: "Gallery", singular: "photo or video", text: "Get guardian consent before publishing photos of children.", permission: "website.manage", model: "galleryItem",
    include: { category: true }, orderBy: { createdAt: "desc" }, search: ["title"],
    fields: [{ name: "title", label: "Caption", required: true }, { name: "categoryId", label: "Category", type: "select", required: true, options: async () => opts(await db.galleryCategory.findMany()) }, { name: "type", label: "Type", type: "select", required: true, default: "PHOTO", options: enumOptions("PHOTO", "VIDEO") }, { name: "imageId", label: "Photo", type: "image", public: true }, { name: "videoUrl", label: "YouTube link (for videos)", wide: true }, { name: "published", label: "Published", type: "checkbox", default: true }],
    columns: [col("Caption", "title"), { label: "Category", render: (r) => r.category.name }, { label: "Type", render: (r) => title(r.type) }, yesNo("Status", "published", "Published", "Draft")],
    prepare: (d, old) => {
      if (d.type === "PHOTO" && !d.imageId && !old?.imageId) throw new UserError("Choose a photo.");
      if (d.type === "VIDEO" && !youtubeId(d.videoUrl)) throw new UserError("Enter a YouTube video link.");
      return d;
    },
  },
  testimonials: {
    title: "Testimonials", singular: "testimonial", text: "Only publish genuine statements, with the person's permission.", permission: "website.manage", model: "testimonial", orderBy: { name: "asc" },
    fields: [name(), { name: "relation", label: "Relation (e.g. Parent of a Class 5 student)", required: true }, { name: "quote", label: "Their words", type: "textarea", required: true, wide: true }, { name: "published", label: "Published", type: "checkbox" }],
    columns: [col("Name", "name"), col("Relation", "relation"), yesNo("Status", "published", "Published", "Draft")],
  },
  facilities: {
    title: "Facilities record", singular: "facility", text: "Used for the public Facilities page and for facility reporting.", permission: "website.manage", model: "facilityRecord", orderBy: { name: "asc" }, search: ["name"],
    fields: [name(), { name: "quantity", label: "Quantity", type: "number", required: true, default: 1 }, { name: "condition", label: "Condition" }, { name: "description", label: "Description", type: "textarea", wide: true }, { name: "showOnWebsite", label: "Show on website", type: "checkbox", default: true }],
    columns: [col("Facility", "name"), col("Quantity", "quantity"), col("Condition", "condition"), yesNo("Website", "showOnWebsite", "Published", "Hidden")],
  },
  "custom-fields": {
    title: "Extra student fields", singular: "field", text: "Add fields when PEF or the office needs information the standard form lacks.", permission: "pef.manage", model: "customField", orderBy: { label: "asc" },
    fields: [{ name: "label", label: "Label", required: true }, { name: "key", label: "Internal key (letters only)", required: true }, { name: "type", label: "Type", type: "select", required: true, default: "text", options: enumOptions("text", "number", "date", "select") }, { name: "options", label: "Choices (comma separated, for select)", wide: true }, { name: "required", label: "Required", type: "checkbox" }, { name: "active", label: "Active", type: "checkbox", default: true }],
    columns: [col("Label", "label"), col("Key", "key"), col("Type", "type"), yesNo("Status", "active", "Active", "Inactive")],
    prepare: (d) => { if (!/^[a-zA-Z][a-zA-Z0-9]{1,30}$/.test(d.key)) throw new UserError("Key must be 2–31 letters or digits, starting with a letter."); return d; },
  },
  "report-templates": {
    title: "PEF report templates", singular: "template", text: "Choose the columns each report needs. Check current official formats first.", permission: "pef.manage", model: "reportTemplate", orderBy: { name: "asc" },
    fields: [name("Report name"), { name: "classId", label: "Only class", type: "select", options: classOptions }, { name: "columns", label: "Columns", type: "multi", required: true, wide: true, options: async () => [...Object.entries(STUDENT_COLUMNS).map(([value, label]) => ({ value, label })), ...(await db.customField.findMany({ where: { active: true } })).map((f) => ({ value: `custom:${f.key}`, label: f.label }))] }, { name: "notes", label: "Source / notes", type: "textarea", wide: true }],
    columns: [col("Report", "name"), { label: "Columns", render: (r) => r.columns.length }, { label: "Export", render: (r) => <a className="link" href={`/admin/reports?type=template&templateId=${r.id}`}>Run report</a> }],
  },
  documents: {
    title: "Office documents", singular: "document", text: "Private store for registration, affiliation and verification paperwork.", permission: "pef.manage", model: "officeDocument", orderBy: { createdAt: "desc" }, search: ["title", "category"],
    fields: [{ name: "title", label: "Title", required: true }, { name: "category", label: "Category", required: true }, { name: "validUntil", label: "Valid until", type: "date" }, { name: "fileId", label: "File (PDF or image)", type: "file" }, { name: "notes", label: "Notes", type: "textarea", wide: true }],
    columns: [col("Title", "title"), col("Category", "category"), { label: "Valid until", render: (r) => fmtDate(r.validUntil) }, { label: "File", render: (r) => (r.fileId ? <a className="link" href={`/files/${r.fileId}`} target="_blank">Open</a> : "—") }],
  },
};

export function youtubeId(url: unknown) {
  return typeof url === "string" ? (url.match(/^https:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/)?.[1] ?? null) : null;
}

export function formValue(f: FieldDef, v: unknown): string {
  if (v === undefined || v === null) return "";
  if (v instanceof Date) return f.type === "datetime" ? toLocalInput(v) : ymd(v);
  return String(v);
}

export async function loadOptions(fields: FieldDef[]) {
  const out: Record<string, Option[]> = {};
  for (const f of fields) if (f.options) out[f.name] = typeof f.options === "function" ? await f.options() : f.options;
  return out;
}
