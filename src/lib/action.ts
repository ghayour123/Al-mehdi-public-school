import "server-only";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { UserError } from "./errors";

export type ActionState = { ok?: boolean; message?: string; detail?: string; at?: number };

/** Turns thrown errors into a safe message for the form. */
export async function run(fn: () => Promise<string | void | { message: string; detail: string }>): Promise<ActionState> {
  try {
    const r = await fn();
    const out = typeof r === "object" ? r : { message: r || "Saved." };
    return { ok: true, at: Date.now(), ...out };
  } catch (e) {
    unstable_rethrow(e);
    return { ok: false, at: Date.now(), message: errorMessage(e) };
  }
}

export function errorMessage(e: unknown) {
  if (e instanceof UserError) return e.message;
  if (e instanceof z.ZodError) return e.issues.map((i) => `${i.path.join(".") || "Input"}: ${i.message}`).slice(0, 3).join("; ");
  const code = (e as { code?: string })?.code;
  if (code === "P2002") return "A record with these details already exists (it must be unique).";
  if (code === "P2003") return "This record is used elsewhere, so it cannot be changed or deleted.";
  if (code === "P2025") return "Record not found.";
  console.error(JSON.stringify({ level: "error", at: new Date().toISOString(), error: e instanceof Error ? e.stack : String(e) }));
  return "Something went wrong. Please try again.";
}
