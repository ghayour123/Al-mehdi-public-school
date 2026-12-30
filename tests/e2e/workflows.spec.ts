import { expect, test, type Page } from "@playwright/test";
import ExcelJS from "exceljs";
import { PASSWORD, signIn, watchErrors } from "./helpers";

test.describe.configure({ mode: "serial" });
const dialog = (page: Page) => page.locator("dialog[open]");
const toast = (page: Page, text: string | RegExp) => expect(page.getByText(text).first()).toBeVisible();
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpH9QAAAABJRU5ErkJggg==", "base64");
let studentUrl = "", documentUrl = "";

test("visitor sends an admission inquiry and checks its status", async ({ page }) => {
  await page.goto("/admissions");
  await page.getByLabel("Child's name").fill("Inquiry Child");
  await page.getByLabel("Date of birth").fill("2019-03-03");
  await page.getByLabel("Class sought *").selectOption("Class 1");
  await page.getByLabel("Parent / guardian name").fill("Inquiry Parent");
  await page.getByLabel("Phone number", { exact: false }).first().fill("0300 1234567");
  await page.getByRole("button", { name: "Send inquiry" }).click();
  const ref = (await page.getByRole("status").locator(".font-mono").textContent())!.trim();
  expect(ref).toMatch(/^AMQ-/);
  await page.getByLabel("Reference").fill(ref);
  await page.getByLabel("Phone number used").fill("03001234567");
  await page.getByRole("button", { name: "Check status" }).click();
  await expect(page.getByText("waiting for review")).toBeVisible();
});

test("office admits from the inquiry, uploads files and issues logins", async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page, "office");
  await page.goto("/admin/admissions");
  await page.getByRole("link", { name: "Admit" }).first().click();
  await expect(page.getByLabel("Full name")).toHaveValue("Inquiry Child");
  await page.getByLabel("Class and section *").selectOption({ label: "Class 1 – A" });
  await page.getByLabel("Father's name").fill("Inquiry Father");
  await page.getByLabel("Gender *").selectOption("MALE");
  await page.getByLabel("B-Form number").fill("123");
  await page.getByLabel("Photograph").setInputFiles({ name: "p.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Admit student" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "13 digits" })).toBeVisible();
  await expect(page.getByLabel("Father's name")).toHaveValue("Inquiry Father"); // input kept after an error
  await page.getByLabel("B-Form number").fill("35202-1234567-1");
  await page.getByRole("button", { name: "Admit student" }).click();
  await page.waitForURL(/\/admin\/students\/(?!new)[a-z0-9]+$/);
  studentUrl = page.url();
  await expect(page.getByRole("heading", { name: "Inquiry Child" })).toBeVisible();

  await page.getByRole("button", { name: "Upload" }).click();
  await dialog(page).getByLabel("Document type").fill("B-Form");
  await dialog(page).getByLabel("File (PDF").setInputFiles({ name: "fake.pdf", mimeType: "application/pdf", buffer: Buffer.from("<script>alert(1)</script>") });
  await dialog(page).getByRole("button", { name: "Upload" }).click();
  await expect(dialog(page).getByRole("alert")).toContainText("Upload a JPG");
  await dialog(page).getByLabel("File (PDF").setInputFiles({ name: "bform.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
  await dialog(page).getByRole("button", { name: "Upload" }).click();
  await expect(page.getByRole("link", { name: "bform.pdf" })).toBeVisible();
  documentUrl = (await page.getByRole("link", { name: "bform.pdf" }).getAttribute("href"))!;
  expect((await page.request.get(documentUrl)).status()).toBe(200);

  await page.getByRole("button", { name: "Create portal login" }).first().click();
  const detail = (await page.getByRole("status").locator(".font-mono").first().textContent())!;
  expect(detail).toContain("Temporary password");
  const [, username, temp] = detail.match(/Username: (\S+)\s*Temporary password: (\S+)/)!;

  // First sign-in forces a password change.
  await signIn(page, username, temp);
  await expect(page).toHaveURL(/change-password/);
  await page.goto("/student");
  await expect(page).toHaveURL(/change-password/);
  await page.getByLabel("Current password").fill(temp);
  await page.getByLabel("New password", { exact: false }).first().fill("Fresh-pass-12345");
  await page.getByLabel("Repeat new password").fill("Fresh-pass-12345");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByRole("heading", { name: "Welcome, Inquiry Child" })).toBeVisible();
  expect(errors.filter((e) => !e.includes("404"))).toEqual([]);
});

test("attendance is saved and corrections need a reason", async ({ page }) => {
  await signIn(page, "teacher1");
  await page.goto("/teacher/attendance");
  await page.getByLabel("Class").selectOption({ label: "Class 1 – A" });
  await page.getByRole("button", { name: "Apply" }).click();
  await page.getByRole("button", { name: "Save attendance" }).click();
  await toast(page, /Attendance saved \(7 changed\)/);
  await expect(page.getByText("Already marked")).toBeVisible();
  await page.locator('label[title="Absent"]').first().click();
  await page.getByRole("button", { name: "Save attendance" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "reason" })).toBeVisible();
  await page.getByLabel("Reason for correction").fill("Marked by mistake");
  await page.getByRole("button", { name: "Save attendance" }).click();
  await toast(page, /Attendance saved \(1 changed\)/);
  await signIn(page, "office");
  await page.goto("/admin/attendance?tab=changes");
  await expect(page.getByText("Marked by mistake")).toBeVisible();
});

test("an exam is created, marked, published and shown to the family", async ({ page }) => {
  await signIn(page, "office");
  await page.goto("/admin/examinations");
  await page.getByRole("button", { name: "Add examination" }).click();
  await dialog(page).getByLabel("Exam name").fill("Workflow Exam");
  await dialog(page).getByLabel("Type").selectOption({ index: 1 });
  await dialog(page).getByLabel("Session").selectOption({ index: 1 });
  await dialog(page).getByLabel("Grading rules").selectOption({ index: 1 });
  const today = new Date().toISOString().slice(0, 10);
  await dialog(page).getByLabel("Starts").fill(today);
  await dialog(page).getByLabel("Ends").fill(today);
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await page.getByRole("row", { name: /Workflow Exam/ }).getByRole("link", { name: "Open" }).click();
  await page.waitForURL(/examinations\/[a-z0-9]+$/);
  const examUrl = page.url();
  await page.getByRole("button", { name: "Add papers" }).click();
  await dialog(page).getByLabel("Section").selectOption({ label: "Class 1 – A" });
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Marks" })).not.toHaveCount(0);
  await expect(page.getByRole("link", { name: "Marks" })).toHaveCount(6); // five papers plus the menu item
  await page.getByRole("table").getByRole("link", { name: "Marks" }).first().click();
  const inputs = page.locator('input[name^="m:"]');
  await expect(inputs).toHaveCount(7);
  for (let i = 0; i < 7; i++) await inputs.nth(i).fill("80");
  await page.getByRole("button", { name: "Save marks" }).click();
  await toast(page, "Marks saved.");
  await page.reload();
  await expect(inputs.first()).toHaveValue("80");

  await signIn(page, "student1");
  await page.goto("/student/results");
  await expect(page.getByText("Workflow Exam")).toHaveCount(0); // hidden until published
  await signIn(page, "office");
  await page.goto(examUrl);
  await page.getByRole("button", { name: "Publish results" }).click();
  await toast(page, "now visible");
  await signIn(page, "student1");
  await page.goto("/student/results");
  await expect(page.getByText("Workflow Exam")).toBeVisible();
  await page.getByRole("link", { name: "Report card" }).first().click();
  await expect(page.getByText("Result Card")).toBeVisible();
});

test("timetable clashes and overdrawn stock are refused", async ({ page }) => {
  await signIn(page, "office");
  await page.goto("/admin/timetable");
  await page.getByLabel("Class and section").selectOption({ label: "Class 4 – A" });
  await page.getByRole("button", { name: "Apply" }).click();
  await page.getByLabel("Subject").selectOption({ label: "English" });
  await page.getByLabel("Teacher").selectOption({ label: "Demo Teacher Ayesha" });
  await page.getByRole("button", { name: "Save period" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "already teaches" })).toBeVisible();

  await page.goto("/admin/inventory");
  await page.getByRole("row", { name: /Demo English Book/ }).getByRole("link", { name: "Open" }).click();
  await page.getByLabel("Action").selectOption("DISTRIBUTE");
  await page.getByLabel("Quantity (per student)").fill("10");
  await page.getByLabel("…or whole section").selectOption({ label: "Class 1 – A" });
  await page.getByRole("button", { name: "Record" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Not enough stock" })).toBeVisible();
  await page.getByLabel("Quantity (per student)").fill("1");
  await page.getByRole("button", { name: "Record" }).click();
  await toast(page, "Distributed to 7 students.");
  await expect(page.getByRole("heading", { name: "Stock: 33 pcs" })).toBeVisible();
});

test("import is all-or-nothing and reports export", async ({ page }) => {
  await signIn(page, "office");
  const template = await page.request.get("/admin/students/import/template");
  expect(template.status()).toBe(200);
  const file = async (rows: string[][]) => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await template.body()) as unknown as ExcelJS.Buffer);
    rows.forEach((r) => wb.worksheets[0].addRow(r));
    return { name: "s.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from(await wb.xlsx.writeBuffer()) };
  };
  const good = ["", "Imported One", "Father One", "Female", "2018-01-01", "", "2026-04-02", "Class 2", "A", "20", "Guardian One", "Father", "03007654321", "", "Village"];
  const bad = ["", "Imported Two", "Father Two", "Male", "not-a-date", "", "2026-04-02", "Class 9", "A", "", "G", "Father", "1", "", ""];
  await page.goto("/admin/students/import");
  await page.getByLabel("File").setInputFiles(await file([good, bad]));
  await page.getByRole("button", { name: "Import" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Nothing imported" })).toBeVisible();
  await page.getByLabel("File").setInputFiles(await file([good]));
  await page.getByRole("button", { name: "Import" }).click();
  await toast(page, "1 students imported.");

  for (const type of ["enrollment", "distribution", "attendance", "staff", "books", "inventory", "sessions", "results", "performance"])
    for (const format of ["xlsx", "pdf"]) {
      const res = await page.request.get(`/admin/reports/export?type=${type}&format=${format}`);
      expect(res.status(), `${type} ${format}`).toBe(200);
      expect((await res.body()).subarray(0, format === "pdf" ? 4 : 2).toString()).toBe(format === "pdf" ? "%PDF" : "PK");
    }
});

test("website content, news and gallery are published from the office", async ({ page }) => {
  await signIn(page, "office");
  await page.goto("/admin/website?section=home");
  await page.getByLabel("Headline").fill("Headline changed by test");
  await page.getByRole("button", { name: "Publish changes" }).click();
  await toast(page, "Website updated.");
  await page.locator('input[name="image"]').setInputFiles({ name: "h.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Update photo" }).click();
  await toast(page, "Homepage photo updated.");
  await page.goto("/");
  await expect(page.getByAltText("Al Mehdi Public School", { exact: true })).toBeVisible();
  // Any other photo position can be replaced by a school picture, and restored to the stock one.
  await page.goto("/admin/website?section=home&photo=classroom");
  await page.locator('input[name="image"]').setInputFiles({ name: "c.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Update photo" }).click();
  await toast(page, "Website photo updated.");
  await page.goto("/about");
  await expect(page.getByAltText("Classroom", { exact: true })).toHaveAttribute("src", /^\/files\//);
  await page.goto("/admin/website?section=home&photo=classroom");
  await page.getByLabel("Remove our photo and show the stock photo").check();
  await page.getByRole("button", { name: "Update photo" }).click();
  await toast(page, "Website photo updated.");
  await page.goto("/about");
  await expect(page.getByAltText("Classroom", { exact: true })).toHaveCount(0);
  await page.goto("/admin/gallery");
  await page.getByRole("button", { name: "Add photo or video" }).click();
  await dialog(page).getByLabel("Caption").fill("Test photo");
  await dialog(page).getByLabel("Category").selectOption({ label: "Campus" });
  await dialog(page).locator('input[name="imageId"]').setInputFiles({ name: "g.png", mimeType: "image/png", buffer: PNG });
  await dialog(page).getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("cell", { name: "Test photo" })).toBeVisible();
  await page.context().clearCookies();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Headline changed by test" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Demo: parent meeting" })).toBeVisible(); // "all" reaches the website
  await expect(page.getByText("Demo: staff meeting")).toHaveCount(0); // staff notices never do
  await page.goto("/gallery");
  const src = (await page.getByAltText("Test photo").getAttribute("src"))!;
  expect((await page.request.get(src)).status()).toBe(200);
});

test("backup can be created and downloaded by the Super Admin only", async ({ page }) => {
  await signIn(page, "superadmin");
  await page.goto("/admin/settings");
  await page.getByRole("button", { name: "Create backup now" }).click();
  await toast(page, "Backup created.");
  const href = (await page.locator('a[href*="backup?file="]').first().getAttribute("href"))!;
  expect((await page.request.get(href)).status()).toBe(200);
  await signIn(page, "office");
  expect((await page.request.get(href)).status()).toBe(404);
});

test("roles cannot reach each other's data", async ({ page, browser }) => {
  // Anonymous
  await page.context().clearCookies();
  await page.goto("/admin/students");
  await expect(page).toHaveURL(/admin\/login/);
  expect((await page.request.get(documentUrl)).status()).toBe(404);
  expect(await (await page.request.get("/admin/reports/export?type=enrollment")).text()).not.toContain("PK");

  // School admin is not a super admin
  await signIn(page, "office");
  const denied = async (path: string, secret: string | RegExp) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Page not found" }), path).toBeVisible();
    expect(await page.content(), path).not.toMatch(secret);
  };
  await denied("/admin/users", /Demo Super Admin|Add administrator/);
  await denied("/admin/permissions", /Save permissions/);
  await denied("/admin/audit", /create-login/);
  await denied("/admin/settings", /backup-\d/);

  // Teacher
  await signIn(page, "teacher1");
  await page.goto(studentUrl);
  await expect(page).toHaveURL(/\/teacher$/);
  expect((await page.request.get(documentUrl)).status()).toBe(404);

  // Parent: only linked children
  await signIn(page, "parent1");
  const other = studentUrl.split("/").pop();
  await denied(`/parent/children/${other}`, /Inquiry Child|Inquiry Father/);
  const enrollment = new URL(await (async () => {
    await signIn(page, "office");
    await page.goto("/admin/examinations");
    await page.getByRole("row", { name: /Demo Test/ }).getByRole("link", { name: "Open" }).click();
    await page.getByRole("link", { name: "Class 2 – A" }).click();
    return (await page.getByRole("link", { name: "View" }).first().getAttribute("href"))!;
  })(), "http://x");
  await signIn(page, "student1");
  await denied(enrollment.pathname + enrollment.search, /Result Card/);
  expect((await page.request.get(documentUrl)).status()).toBe(404);

  // Server actions re-check permissions: replay an office request with a parent's cookies.
  const office = await browser.newContext();
  const admin = await office.newPage();
  await signIn(admin, "office");
  await admin.goto("/admin/subjects");
  await admin.getByRole("button", { name: "Add subject" }).click();
  await dialog(admin).getByLabel("Name").fill("Replay Subject");
  await dialog(admin).getByLabel("Short code").fill("RPL");
  const captured = admin.waitForRequest((r) => r.method() === "POST" && !!r.headers()["next-action"]);
  await dialog(admin).getByRole("button", { name: "Save" }).click();
  const request = await captured;
  await expect(admin.getByRole("cell", { name: "Replay Subject" })).toBeVisible();
  await admin.getByRole("row", { name: /Replay Subject/ }).getByRole("link", { name: "Open" }).click();
  await admin.getByRole("button", { name: "Delete" }).click();
  await dialog(admin).getByRole("button", { name: "Yes, delete" }).click();
  await admin.waitForURL(/\/admin\/subjects$/);
  const headers = await request.allHeaders();
  delete headers.cookie;
  await page.request.post(request.url(), { headers, data: request.postDataBuffer()!, maxRedirects: 0 });
  await admin.reload();
  await expect(admin.getByRole("cell", { name: "Replay Subject" })).toHaveCount(0);
  // The same request with the office cookie does create it, which proves the replay itself is valid.
  await admin.request.post(request.url(), { headers, data: request.postDataBuffer()! });
  await admin.reload();
  await expect(admin.getByRole("cell", { name: "Replay Subject" })).toHaveCount(1);
  await office.close();
});

test("repeated wrong passwords lock the account", async ({ page }) => {
  await page.goto("/login");
  for (let i = 0; i < 6; i++) {
    await page.getByLabel("Username or email").fill("teacher3");
    await page.locator('input[name="password"]').fill(i < 5 ? "wrong-password-1" : PASSWORD);
    const done = page.waitForResponse((r) => r.request().method() === "POST");
    await page.getByRole("button", { name: "Sign in" }).click();
    await done;
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  }
  // The sixth attempt used the correct password and is still refused.
  await expect(page.getByRole("alert").filter({ hasText: "locked for 15 minutes" })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});
