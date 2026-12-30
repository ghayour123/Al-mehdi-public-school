import { expect, test, type Page } from "@playwright/test";
import { signIn, watchErrors } from "./helpers";

const dialog = (page: Page) => page.locator("dialog[open]");
const toast = (page: Page, text: string | RegExp) => expect(page.getByText(text).first()).toBeVisible();
async function add(page: Page, resource: string, button: string, fill: () => Promise<void>) {
  await page.goto(`/admin/${resource}`);
  await page.getByRole("button", { name: button }).click();
  await fill();
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(dialog(page)).toHaveCount(0);
}
const field = (page: Page, name: string) => dialog(page).locator(`[name="${name}"]`);

test("staff, logins, assignments and staff attendance", async ({ page, browser }) => {
  const errors = watchErrors(page);
  await signIn(page, "office");
  await add(page, "teachers", "Add teacher", async () => {
    await field(page, "employeeNo").fill("T-100");
    await field(page, "name").fill("New Teacher");
    await field(page, "gender").selectOption("FEMALE");
    await field(page, "designation").fill("Teacher");
  });
  await page.getByRole("row", { name: /New Teacher/ }).getByRole("link", { name: "Open" }).click();
  await page.getByRole("button", { name: "Assign" }).click();
  await field(page, "sectionId").selectOption({ label: "Class 5 – A" });
  await field(page, "subjectId").selectOption({ label: "English" });
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("cell", { name: "Class 5 – A" })).toBeVisible();
  await page.getByRole("button", { name: "Create portal login" }).click();
  const [, user, temp] = (await page.getByRole("status").locator(".font-mono").textContent())!.match(/Username: (\S+)\s*Temporary password: (\S+)/)!;
  const other = await (await browser.newContext()).newPage();
  await signIn(other, user, temp);
  await expect(other).toHaveURL(/change-password/);

  await page.goto("/admin/attendance?tab=staff");
  await page.getByRole("button", { name: "Save attendance" }).click();
  await toast(page, /Attendance saved \(5 changed\)/);
  expect(errors).toEqual([]);
});

test("transfer and re-admission keep history", async ({ page }) => {
  await signIn(page, "office");
  await page.goto("/admin/students?q=Maryam+30");
  await page.getByRole("link", { name: /Maryam 30/ }).click();
  await page.getByRole("button", { name: "Transfer / withdraw / status" }).click();
  page.on("dialog", (d) => d.accept());
  await field(page, "note").fill("Moved to another city");
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Transferred", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Transfer / withdraw / status" }).click();
  await field(page, "sectionId").selectOption({ label: "Class 4 – A" });
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Re-admitted")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Moved to another city" })).toHaveCount(1); // not copied onto the re-admission
});

test("PEF fields and report templates, events and scheduled announcements", async ({ page }) => {
  await signIn(page, "office");
  await add(page, "custom-fields", "Add field", async () => {
    await field(page, "label").fill("Tehsil");
    await field(page, "key").fill("tehsil");
  });
  await page.goto("/admin/students?q=Ali+1");
  await page.getByRole("link", { name: "Demo Student Ali 1", exact: true }).click();
  await page.getByRole("link", { name: "Edit" }).click();
  await page.locator('[name="cf:tehsil"]').fill("Sample Tehsil");
  await page.getByRole("button", { name: "Save changes" }).click();
  await toast(page, "Student updated.");
  await add(page, "report-templates", "Add template", async () => {
    await field(page, "name").fill("Check template");
    await dialog(page).getByLabel("Student name").check();
    await dialog(page).getByLabel("Tehsil").check();
  });
  await page.getByRole("link", { name: "Run report" }).click();
  await expect(page.getByRole("cell", { name: "Sample Tehsil" })).toBeVisible();

  await add(page, "events", "Add event", async () => {
    await field(page, "title").fill("Checked event");
    await field(page, "startAt").fill("2027-02-01T09:00");
    await field(page, "description").fill("Details");
  });
  await add(page, "announcements", "Add announcement", async () => {
    await field(page, "title").fill("Future notice");
    await field(page, "body").fill("Not yet");
    await field(page, "publishAt").fill("2028-01-01T09:00");
  });
  await expect(page.getByText("Scheduled", { exact: true })).toBeVisible();
  await page.goto("/news");
  await expect(page.getByText("Checked event")).toBeVisible();
  await expect(page.getByText("Future notice")).toHaveCount(0);
});

test("new session, copied sections and promotion", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await signIn(page, "office");
  await add(page, "sessions", "Add session", async () => {
    await field(page, "name").fill("Next session");
    await field(page, "startDate").fill("2027-04-01");
    await field(page, "endDate").fill("2028-03-31");
  });
  await page.goto("/admin/promotion");
  await page.getByRole("button", { name: "Copy sections to new session" }).click();
  await field(page, "from").selectOption({ index: 2 });
  await field(page, "to").selectOption({ label: "Next session" });
  await dialog(page).getByRole("button", { name: "Copy" }).click();
  await toast(page, "5 section(s) created");
  await page.reload();
  const source = page.locator('select[name="source"]');
  const value = async (text: RegExp) => (await source.locator("option").filter({ hasText: text }).first().getAttribute("value"))!;
  await source.selectOption(await value(/2026-27: Class 1 – A/));
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(page.locator('input[name="student"]').first()).toBeVisible();
  const n = await page.locator('input[name="student"]').count();
  const target = page.locator('select[name="targetId"]');
  await target.selectOption((await target.locator("option").filter({ hasText: /Next session: Class 2 – A/ }).getAttribute("value"))!);
  await page.getByRole("button", { name: "Apply to selected" }).click();
  await expect(page.getByText("No active students in this section")).toBeVisible();
  await page.goto("/admin/students?q=Ali+1");
  await page.getByRole("link", { name: "Demo Student Ali 1", exact: true }).click();
  await expect(page.getByRole("cell", { name: "Promoted" })).toBeVisible();
  expect(n).toBeGreaterThan(0);
});
