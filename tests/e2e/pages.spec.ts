import { expect, test } from "@playwright/test";
import { signIn, visit, watchErrors } from "./helpers";

const PUBLIC = ["/", "/about", "/academics", "/facilities", "/admissions", "/staff", "/news", "/gallery", "/contact", "/login", "/admin/login", "/forgot-password"];
const ADMIN = ["dashboard", "students", "students/new", "students/import", "admissions", "teachers", "staff", "promotion", "sessions", "classes", "sections", "subjects", "attendance", "attendance?tab=staff", "attendance?tab=changes", "timetable", "periods", "examinations", "exam-types", "marks", "results", "grading", "inventory", "inventory-categories", "announcements", "reports", "pef", "report-templates", "custom-fields", "documents", "website", "events", "gallery", "gallery-categories", "facilities", "testimonials", "users", "permissions", "audit", "settings"].map((p) => `/admin/${p}`);

for (const [device, viewport] of [["desktop", { width: 1366, height: 850 }], ["phone", { width: 375, height: 760 }]] as const) {
  test.describe(device, () => {
    test.use({ viewport });
    test("public pages render without errors or sideways scroll", async ({ page }) => {
      const errors = watchErrors(page);
      for (const p of PUBLIC) await visit(page, p);
      expect(errors).toEqual([]);
    });
    test("every admin page renders", async ({ page }) => {
      test.setTimeout(240_000);
      const errors = watchErrors(page);
      await signIn(page, "superadmin");
      for (const p of ADMIN) await visit(page, p);
      for (const list of ["students", "teachers", "classes", "sections", "subjects", "examinations", "inventory", "grading", "announcements"]) {
        await visit(page, `/admin/${list}`);
        await visit(page, (await page.locator("table tbody a").first().getAttribute("href"))!);
      }
      expect(errors).toEqual([]);
    });
    test("portal pages render", async ({ page }) => {
      const errors = watchErrors(page);
      for (const [user, paths] of [
        ["teacher1", ["/teacher", "/teacher/classes", "/teacher/attendance", "/teacher/marks", "/teacher/timetable", "/teacher/announcements"]],
        ["student1", ["/student", "/student/attendance", "/student/results", "/student/timetable", "/student/books", "/student/announcements"]],
        ["parent1", ["/parent", "/parent/announcements"]],
      ] as const) {
        await signIn(page, user);
        for (const p of paths) await visit(page, p);
      }
      const child = await (await page.goto("/parent"), page.getByRole("link", { name: "View details" }).first().getAttribute("href"));
      for (const tab of ["overview", "attendance", "results", "timetable", "books"]) await visit(page, `${child}?tab=${tab}`);
      expect(errors).toEqual([]);
    });
  });
}
