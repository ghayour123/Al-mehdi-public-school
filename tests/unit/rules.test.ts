import { describe, expect, it } from "vitest";
import { gradeFor, parseBands, positions, summarise } from "@/lib/grades";
import { hasPermission } from "@/lib/permissions";
import { hashPassword, passwordProblem, temporaryPassword, verifyPassword } from "@/lib/password";
import { sniff } from "@/lib/sniff";

const bands = parseBands("A | 80 | Great\nB | 50\nF | 0");

describe("grading", () => {
  it("uses the highest band reached, including boundaries", () => {
    expect([gradeFor(80, bands)?.grade, gradeFor(79.9, bands)?.grade, gradeFor(0, bands)?.grade]).toEqual(["A", "B", "F"]);
  });
  it("rejects scales without a zero band or with bad lines", () => {
    expect(() => parseBands("A | 80")).toThrow();
    expect(() => parseBands("A | x\nF | 0")).toThrow();
  });
  it("fails a student who misses any paper's pass mark and waits for all marks", () => {
    const paper = { max: 100, pass: 40, absent: false };
    expect(summarise([{ ...paper, obtained: 95 }, { ...paper, obtained: 30 }], bands)).toMatchObject({ percent: 62.5, grade: "B", passed: false });
    expect(summarise([{ ...paper, obtained: 95 }, { ...paper, obtained: null }], bands)).toMatchObject({ complete: false, grade: "—", passed: false });
    expect(summarise([{ ...paper, obtained: 0, absent: true }], bands).passed).toBe(false);
  });
  it("ranks ties equally and skips incomplete results", () => {
    expect(positions([{ percent: 90, complete: true }, { percent: 70, complete: true }, { percent: 90, complete: true }, { percent: 99, complete: false }])).toEqual([1, 3, 1, null]);
  });
});

describe("permissions", () => {
  it("gives Super Admin everything and portal roles nothing", () => {
    expect(hasPermission("SUPER_ADMIN", [], "system.manage")).toBe(true);
    for (const role of ["TEACHER", "STUDENT", "PARENT"] as const) expect(hasPermission(role, ["students.view"], "students.view")).toBe(false);
  });
  it("limits School Admin to granted, non-reserved permissions", () => {
    expect(hasPermission("ADMIN", ["students.view"], "students.view")).toBe(true);
    expect(hasPermission("ADMIN", [], "students.view")).toBe(false);
    expect(hasPermission("ADMIN", ["users.manage"], "users.manage")).toBe(false);
  });
});

describe("passwords and uploads", () => {
  it("salts hashes and verifies only the right password", async () => {
    const [a, b] = [await hashPassword("correct-horse-9"), await hashPassword("correct-horse-9")];
    expect(a).not.toBe(b);
    expect(await verifyPassword("correct-horse-9", a)).toBe(true);
    expect(await verifyPassword("wrong-horse-99", a)).toBe(false);
  });
  it("issues temporary passwords that satisfy the policy", () => {
    expect(passwordProblem(temporaryPassword())).toBeNull();
    expect(passwordProblem("short1")).not.toBeNull();
  });
  it("identifies files by content", () => {
    expect(sniff(Buffer.from("%PDF-1.7"))?.ext).toBe("pdf");
    expect(sniff(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
  });
});
