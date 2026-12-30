"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { run, type ActionState } from "@/lib/action";
import { audit } from "@/lib/audit";
import { RESOURCES, type FieldDef } from "@/lib/resources";
import { UserError } from "@/lib/errors";
import { removeFile, saveUpload } from "@/lib/files";
import { fromLocalInput, isYmd, toDate } from "@/lib/utils";

async function parseField(f: FieldDef, form: FormData, uploaded: string[]): Promise<unknown> {
  if (f.type === "checkbox") return form.get(f.name) === "on";
  if (f.type === "multi") {
    const v = form.getAll(f.name).map(String);
    if (f.required && !v.length) throw new UserError(`${f.label}: choose at least one.`);
    return v;
  }
  if (f.type === "image" || f.type === "file") {
    const file = form.get(f.name);
    if (!(file instanceof File) || !file.size) return undefined;
    const saved = await saveUpload(file, { images: f.type === "image", isPublic: f.public });
    uploaded.push(saved.id);
    return saved.id;
  }
  const v = String(form.get(f.name) ?? "").trim();
  if (!v) {
    if (f.required) throw new UserError(`${f.label} is required.`);
    return null;
  }
  if (v.length > 5000) throw new UserError(`${f.label} is too long.`);
  if (f.type === "number") {
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 1_000_000) throw new UserError(`${f.label} must be a whole number.`);
    return n;
  }
  if (f.type === "date") { if (!isYmd(v)) throw new UserError(`${f.label} is not a valid date.`); return toDate(v); }
  if (f.type === "datetime") { const d = fromLocalInput(v); if (isNaN(+d)) throw new UserError(`${f.label} is not valid.`); return d; }
  if (f.type === "time" && !/^\d{2}:\d{2}$/.test(v)) throw new UserError(`${f.label} is not a valid time.`);
  if (f.type === "select" && Array.isArray(f.options) && !f.options.some((o) => o.value === v)) throw new UserError(`${f.label}: invalid choice.`);
  return v;
}

export async function saveResource(key: string, id: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  return run(async () => {
    const r = Object.hasOwn(RESOURCES, key) ? RESOURCES[key] : null;
    if (!r) throw new UserError("Unknown record type.");
    await requirePermission(r.permission);
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const model = db[r.model] as any;
    const existing = id ? await model.findFirstOrThrow({ where: { id, ...r.where }, include: r.include }) : null;
    const uploaded: string[] = [];
    let saved;
    try {
      let data: Record<string, unknown> = {};
      for (const f of r.fields) data[f.name] = await parseField(f, form, uploaded);
      if (r.prepare) data = await r.prepare(data, existing);
      // Optional columns with database defaults must not be written as null.
      for (const f of r.fields) if (data[f.name] === null && f.default !== undefined) delete data[f.name];
      saved = id ? await model.update({ where: { id }, data }) : await model.create({ data: { ...data, ...r.fixed } });
    } catch (e) {
      for (const f of uploaded) await removeFile(f);
      throw e;
    }
    for (const f of r.fields) if ((f.type === "image" || f.type === "file") && existing?.[f.name] && saved[f.name] !== existing[f.name]) await removeFile(existing[f.name]);
    await r.after?.(saved);
    await audit(id ? "update" : "create", r.model as string, saved.id);
    revalidatePath("/admin", "layout");
    return id ? "Changes saved." : `New ${r.singular} added.`;
  });
}

export async function deleteResource(key: string, id: string, _: ActionState): Promise<ActionState> {
  const res = await run(async () => {
    const r = Object.hasOwn(RESOURCES, key) ? RESOURCES[key] : null;
    if (!r || r.noDelete) throw new UserError("This record cannot be deleted.");
    await requirePermission(r.permission);
    const model = db[r.model] as any;
    const old = await model.delete({ where: { id } });
    for (const f of r.fields) if (f.type === "image" || f.type === "file") await removeFile(old[f.name]);
    await audit("delete", r.model as string, id, { record: old });
    revalidatePath("/admin", "layout");
  });
  if (res.ok) redirect(`/admin/${key}`);
  return res;
}
