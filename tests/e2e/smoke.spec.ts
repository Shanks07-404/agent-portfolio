import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SECTIONS = ["About", "Projects", "Experience", "Skills", "Achievements", "Journey", "Contact"];

test("hero answers who, what and how to contact without scrolling", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  const vh = page.viewportSize()!.height;
  for (const loc of [
    page.getByRole("heading", { level: 1 }),
    page.locator('[data-slot="hero-subtitle"]'),
    page.getByRole("link", { name: "Email me" }),
    page.getByRole("link", { name: "Download CV" }).first(),
  ]) {
    const box = await loc.boundingBox();
    expect(box, "element rendered").not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(vh);
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Vrushank\s*Tipnis/);
});

test("every section has its plain name and its agent name", async ({ page }) => {
  await page.goto("/");
  for (const name of SECTIONS) {
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  await expect(page.getByText("execution traces")).toBeVisible();
  await expect(page.getByText("tool registry")).toBeVisible();
});

test("no broken in-page anchors", async ({ page }) => {
  await page.goto("/");
  const hrefs = await page.$$eval('a[href^="#"]', (as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
  expect(hrefs.length).toBeGreaterThan(20);
  for (const h of hrefs) {
    expect(await page.locator(h).count(), `target for ${h}`).toBe(1);
  }
});

test("CV is downloadable", async ({ request }) => {
  const res = await request.get("/Vrushank_Tipnis_CV.pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("pdf");
});

test("no horizontal overflow", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("draft content never reaches production", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('[data-project="senselink"]')).toHaveCount(0);
});

test("execution traces expand", async ({ page }) => {
  await page.goto("/");
  const trace = page.locator('[data-project="agent-builder-platform"] details');
  await trace.locator("summary").click();
  await expect(trace.getByText("Goal", { exact: true })).toBeVisible();
});

test("accessibility: no serious or critical axe violations", async ({ page }) => {
  await page.goto("/");
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.nodes.length} nodes`)).toEqual([]);
});

test.describe("agent hero", () => {
  test("narrates real visitor signals", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-narration]")).toContainText(/operator detected: (desktop|touch device)/, { timeout: 8000 });
  });

  test("swaps the static pinout for the 3D core on first interaction", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-hero-visual]")).toHaveAttribute("data-hero-visual", "static");
    await page.mouse.move(300, 300);
    await page.mouse.move(600, 400);
    await page.waitForTimeout(500);
    const mode = await page.locator("[data-hero-visual]").getAttribute("data-hero-visual");
    const hasWebGL = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
    if (hasWebGL) await expect(page.locator("[data-hero-visual]")).toHaveAttribute("data-hero-visual", "3d");
    else expect(mode).toBe("static");
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("keeps the static pinout", async ({ page }) => {
      await page.goto("/");
      await page.mouse.move(300, 300);
      await page.waitForTimeout(1500);
      await expect(page.locator("[data-hero-visual]")).toHaveAttribute("data-hero-visual", "static");
      await expect(page.locator("canvas")).toHaveCount(0);
    });
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("all content is present", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Vrushank\s*Tipnis/);
    for (const name of SECTIONS) {
      await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    await expect(page.getByRole("figure")).toBeVisible();
  });
});
