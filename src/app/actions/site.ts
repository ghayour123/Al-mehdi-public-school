"use server";
import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp, requirePermission } from "@/lib/auth";
import { run, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { UserError } from "@/lib/errors";
import { allow } from "@/lib/rate-limit";
import { CONTENT, type ContentKey } from "@/lib/content";
import { removeFile, saveUpload } from "@/lib/files";
import { PHOTO_SLOTS, type Slot } from "@/lib/photos";
import { isYmd, title, toDate, today } from "@/lib/utils";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const phone = z.string().transform((v) => v.replace(/[^\d+]/g, "")).refine((v) => v.length >= 7 && v.length <= 15, "Enter a valid phone number");

async function guard(form: FormData, bucket: string) {
  if (s(form, "website")) throw new UserError("Submission rejected."); // hidden field that only bots fill
  if (!(await allow(`${bucket}:${await clientIp()}`, 5, 3600))) throw new UserError("Too many submissions. Please try later or visit the school office.");
}

export async function submitInquiry(_: ActionState, form: FormData): Promise<ActionState> {
  return run(async () => {
    await guard(form, "inquiry");
    const data = z.object({
      childName: z.string().min(2).max(100), dob: z.string().refine((v) => isYmd(v) && v < today(), "Enter a valid date of birth"),
      classSought: z.string().min(1).max(40), guardianName: z.string().min(2).max(100), phone, message: z.string().max(1000),
    }).parse({ childName: s(form, "childName"), dob: s(form, "dob"), classSought: s(form, "classSought"), guardianName: s(form, "guardianName"), phone: s(form, "phone"), message: s(form, "message") });
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const reference = "AMQ-" + Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
    await db.admissionInquiry.create({ data: { ...data, dob: toDate(data.dob), message: data.message || null, reference } });
    return { message: "Inquiry received. The school office will contact you. Keep this reference to check the status:", detail: reference };
  });
}

export async function inquiryStatus(_: ActionState, form: FormData): Promise<ActionState> {
  return run(async () => {
    if (!(await allow(`status:${await clientIp()}`, 20, 3600))) throw new UserError("Too many attempts. Please try later.");
    const row = await db.admissionInquiry.findUnique({ where: { reference: s(form, "reference").toUpperCase() } });
    const given = s(form, "phone").replace(/[^\d+]/g, "");
    if (!row || row.phone !== given) throw new UserError("No inquiry matches that reference and phone number.");
    const label = { NEW: "Received, waiting for review", CONTACTED: "The office has been in contact", ACCEPTED: "Accepted — please visit the school to complete admission", REJECTED: "Not accepted — please contact the office", ADMITTED: "Admitted" }[row.status];
    return { message: `Status for ${row.reference}`, detail: label ?? title(row.status) };
  });
}

export async function submitContact(_: ActionState, form: FormData) {
  return run(async () => {
    await guard(form, "contact");
    const data = z.object({ name: z.string().min(2).max(100), phone, email: z.union([z.literal(""), z.string().email()]), message: z.string().min(5).max(2000) })
      .parse({ name: s(form, "name"), phone: s(form, "phone"), email: s(form, "email"), message: s(form, "message") });
    await db.contactMessage.create({ data: { ...data, email: data.email || null } });
    return "Thank you. Your message has been sent.";
  });
}

export async function updateInquiry(id: string, _: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission("admissions.manage");
    const status = z.enum(["NEW", "CONTACTED", "ACCEPTED", "REJECTED", "ADMITTED"]).parse(s(form, "status"));
    await db.admissionInquiry.update({ where: { id }, data: { status, officeNotes: s(form, "officeNotes").slice(0, 1000) || null } });
    await audit("update", "AdmissionInquiry", id, { status });
    revalidatePath("/admin/admissions");
    return "Inquiry updated.";
  });
}

export async function handleMessage(id: string, handled: boolean, _: ActionState) {
  return run(async () => {
    await requirePermission("admissions.manage");
    await db.contactMessage.update({ where: { id }, data: { handled } });
    revalidatePath("/admin/admissions");
    return "Updated.";
  });
}

export async function saveContent(key: ContentKey, _: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission("website.manage");
    if (!Object.hasOwn(CONTENT, key)) throw new UserError("Unknown section.");
    const value = Object.fromEntries(Object.keys(CONTENT[key].fields).map((k) => [k, s(form, k).replace(/\r/g, "").slice(0, 5000)]));
    await db.contentBlock.upsert({ where: { key }, create: { key, value }, update: { value } });
    await audit("update", "ContentBlock", key);
    revalidatePath("/", "layout");
    return "Website updated.";
  });
}

/** Replace a stock photo slot with a school photo, or go back to the stock one. */
export async function saveSitePhoto(slot: Slot, _: ActionState, form: FormData) {
  return run(async () => {
    await requirePermission("website.manage");
    if (!Object.hasOwn(PHOTO_SLOTS, slot)) throw new UserError("Unknown photo.");
    const file = form.get("image"), remove = form.get("remove") === "on";
    const has = file instanceof File && file.size > 0;
    if (!has && !remove) throw new UserError("Choose a photo, or tick remove.");
    const saved = ((await db.contentBlock.findUnique({ where: { key: "photos" } }))?.value ?? {}) as Record<string, string | null>;
    const legacy = slot === "hero" ? ((await db.contentBlock.findUnique({ where: { key: "hero" } }))?.value as { id?: string } | null)?.id : undefined;
    const old = saved[slot] ?? legacy;
    const value = { ...saved, [slot]: has ? (await saveUpload(file, { images: true, isPublic: true })).id : null };
    await db.contentBlock.upsert({ where: { key: "photos" }, create: { key: "photos", value }, update: { value } });
    if (slot === "hero") await db.contentBlock.deleteMany({ where: { key: "hero" } });
    await removeFile(old);
    await audit("update", "ContentBlock", `photo:${slot}`);
    revalidatePath("/", "layout");
    return slot === "hero" ? "Homepage photo updated." : "Website photo updated.";
  });
}
