import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";

const N = 16384, r = 8, p = 5, LEN = 64;
const derive = (password: string, salt: Buffer, n: number, rr: number, pp: number) =>
  new Promise<Buffer>((res, rej) =>
    scrypt(password, salt, LEN, { N: n, r: rr, p: pp, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, N, r, p);
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [alg, n, rr, pp, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !hash) return false;
  const key = await derive(password, Buffer.from(salt, "base64"), +n, +rr, +pp);
  const want = Buffer.from(hash, "base64");
  return want.length === key.length && timingSafeEqual(want, key);
}

export function passwordProblem(password: string): string | null {
  if (password.length < 10) return "Use at least 10 characters.";
  if (password.length > 128) return "Password is too long.";
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) return "Include both letters and numbers.";
  return null;
}

export function temporaryPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyz", digits = "23456789";
  const pick = (set: string, n: number) => Array.from({ length: n }, () => set[randomInt(set.length)]).join("");
  return `${pick(letters, 4)}-${pick(digits, 4)}-${pick(letters, 4)}`;
}
