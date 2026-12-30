import { expect, type Page } from "@playwright/test";
export const PASSWORD = "Demo-pass-2026";

export async function signIn(page: Page, username: string, password = PASSWORD) {
  const admin = username === "superadmin" || username === "office";
  await page.context().clearCookies();
  await page.goto(admin ? "/admin/login" : "/login");
  await page.getByLabel("Username or email").fill(username);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
}

export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(`${page.url()} ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`));
  page.on("response", (r) => r.status() >= 500 && errors.push(`${r.status()} ${r.url()}`));
  return errors;
}

export async function visit(page: Page, path: string) {
  const res = await page.goto(path);
  expect(res?.status(), path).toBe(200);
  await page.waitForLoadState("networkidle");
  await expect(page.locator("h1").first(), path).toBeVisible();
  await expect(page.locator("h1").first(), path).not.toHaveText("Page not found");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
}
