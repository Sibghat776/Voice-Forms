import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const PASSWORD = "local-preview-password-2026";
const SHOTS = path.join(process.cwd(), "screenshots");
const WIDTHS = [320, 360, 768, 1280, 1920];
const THEMES = ["light", "dark"] as const;

test.beforeAll(() => {
  fs.mkdirSync(SHOTS, { recursive: true });
});

async function prepare(page: Page, theme: (typeof THEMES)[number], width: number) {
  await page.setViewportSize({ width, height: 1000 });
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
  await page.addInitScript((value) => {
    try {
      localStorage.setItem("vf-theme", value);
    } catch {
      /* storage may be blocked */
    }
  }, theme);
}

async function shot(page: Page, name: string) {
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true, animations: "disabled" });
}

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.locator("#admin-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL("**/admin");
  await page.waitForTimeout(700);
}

test.describe.serial("client-ready walkthrough", () => {
  test("admin login and overview in both themes", async ({ browser }) => {
    for (const theme of THEMES) {
      const context = await browser.newContext();
      const page = await context.newPage();
      await prepare(page, theme, 1280);
      await page.goto("/admin/login");
      await expect(page.getByRole("heading", { name: "Admin sign in" })).toBeVisible();
      await shot(page, `login-1280-${theme}`);
      await page.setViewportSize({ width: 320, height: 900 });
      await shot(page, `login-320-${theme}`);

      await page.setViewportSize({ width: 1280, height: 1000 });
      await page.locator("#admin-password").fill(PASSWORD);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.waitForURL("**/admin");
      await expect(page.getByText("Responses", { exact: true }).first()).toBeVisible();
      await page.waitForTimeout(800);
      await shot(page, `overview-1280-${theme}`);
      await page.setViewportSize({ width: 768, height: 1000 });
      await shot(page, `overview-768-${theme}`);
      await page.setViewportSize({ width: 320, height: 1000 });
      await shot(page, `overview-320-${theme}`);

      await page.setViewportSize({ width: 1280, height: 1000 });
      await page.goto("/admin/forms");
      await page.waitForTimeout(500);
      await shot(page, `forms-1280-${theme}`);
      await page.goto("/admin/responses");
      await page.waitForTimeout(600);
      await shot(page, `responses-1280-${theme}`);
      await context.close();
    }
  });

  test("public pages at every width in both themes", async ({ browser }) => {
    for (const theme of THEMES) {
      const context = await browser.newContext();
      const page = await context.newPage();
      for (const width of WIDTHS) {
        await prepare(page, theme, width);
        await page.goto("/");
        await expect(page.getByRole("heading", { name: "Choose a form." })).toBeVisible();
        await expect(page.locator('a[href="/admin/login"]')).toHaveCount(1);
        await shot(page, `home-${width}-${theme}`);

        await page.goto("/f/principals-convention-2026");
        await expect(page.getByRole("button", { name: /Send registration/i })).toBeVisible();
        await shot(page, `form-empty-${width}-${theme}`);
      }
      await context.close();
    }
  });

  test("create, publish, submit and operate a response end to end", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await login(page);

    await page.goto("/admin/forms/new");
    await expect(page.getByText(/Canvas · 0 fields/i)).toBeVisible();

    await page.getByRole("button", { name: "Short text", exact: true }).click();
    await page.locator("#prop-label").fill("School Name");
    await page.getByRole("button", { name: "Image upload", exact: true }).click();
    await page.locator("#prop-label").fill("School Stamp");
    await page.getByRole("button", { name: "Signature", exact: true }).click();
    await page.locator("#prop-label").fill("Signature");

    await page.getByRole("button", { name: "Form", exact: true }).click();
    await page.locator("#form-title").fill("Walkthrough Registration");
    await page.locator("#form-slug").fill("walkthrough-registration");
    await page.locator("#form-event").selectOption({ label: "Principals' Convention 2026" });
    await shot(page, "builder-1440-light");

    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(page.getByText("Form published.")).toBeVisible();
    await page.waitForTimeout(500);

    await page.goto("/");
    const card = page.locator('a[href="/f/walkthrough-registration"]');
    await expect(card).toBeVisible();
    await shot(page, "home-with-created-form-1440-light");
    await card.click();
    await page.waitForURL("**/f/walkthrough-registration");
    await expect(page.getByRole("button", { name: /Send registration/i })).toBeVisible();

    await page.getByRole("button", { name: /Send registration/i }).click();
    await expect(page.getByText(/Please check the highlighted fields/i)).toBeVisible();
    await shot(page, "form-error-1440-light");

    await page.getByLabel("School Name").fill("Walkthrough School");
    await page.getByLabel("Upload School Stamp").setInputFiles("tests/fixtures/stamp.png");
    await page.getByRole("button", { name: "Upload instead" }).click();
    await page.getByLabel("Upload Signature").setInputFiles("tests/fixtures/signature.png");
    await expect(page.getByText("Uploaded signature")).toBeVisible();
    await page.locator("#consent-text").click();
    await page.waitForTimeout(400);
    await shot(page, "form-filled-1440-light");
    await page.waitForTimeout(2000);

    await page.getByRole("button", { name: /Send registration/i }).click();
    await expect(page.getByRole("heading", { name: /Thank you/ })).toBeVisible({ timeout: 30_000 });
    const refNo = (await page.locator("p.font-serif.text-2xl").first().innerText()).trim();
    expect(refNo).toMatch(/^VF-\d{4}$/);
    await shot(page, "form-success-1440-light");

    await page.goto("/admin/responses");
    await page.getByLabel("Search responses").fill(refNo);
    await page.waitForTimeout(900);
    await expect(page.getByText("Walkthrough School").first()).toBeVisible();
    await page.getByRole("button", { name: `View ${refNo}` }).click();
    await expect(page.getByRole("dialog", { name: "Response detail" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open filled PDF" })).toBeVisible();
    await shot(page, "response-drawer-1440-light");

    const pdfHref = await page.getByRole("link", { name: "Open filled PDF" }).getAttribute("href");
    expect(pdfHref).toBeTruthy();
    const pdfResponse = await page.request.get(pdfHref!);
    expect(pdfResponse.status()).toBe(200);
    expect(pdfResponse.headers()["content-type"]).toContain("application/pdf");
    expect((await pdfResponse.body()).byteLength).toBeGreaterThan(10_000);

    const whatsapp = page.getByRole("link", { name: /WhatsApp/ }).last();
    expect(await whatsapp.getAttribute("href")).toContain("wa.me");

    await page.locator("#response-status").selectOption("confirmed");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Response updated.")).toBeVisible();
    await page.getByRole("button", { name: "Close detail" }).click();

    const formFilter = page.getByLabel("Filter by form");
    const option = formFilter.locator("option", { hasText: "Walkthrough Registration" }).first();
    await formFilter.selectOption((await option.getAttribute("value"))!);
    await page.waitForTimeout(600);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: /Download PDF/ }).click(),
    ]);
    const pdfPath = path.join(SHOTS, "walkthrough-responses-report.pdf");
    await download.saveAs(pdfPath);
    expect(fs.statSync(pdfPath).size).toBeGreaterThan(10_000);

    await page.goto("/admin");
    await page.waitForTimeout(700);
    await shot(page, "overview-with-data-1440-light");

    await page.getByRole("button", { name: /Sign out/i }).last().click();
    await page.waitForURL("**/admin/login");
  });
});
