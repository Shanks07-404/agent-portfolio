import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SECTIONS = ["About", "Projects", "Experience", "Skills", "Achievements", "Journey", "Contact"];

async function inViewport(page: Page, sel: ReturnType<Page["locator"]>) {
  const vh = page.viewportSize()!.height;
  const box = await sel.boundingBox();
  expect(box, "element rendered").not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(vh);
}

test.describe("encounter (/)", () => {
  test("name, role and contact are visible without scrolling", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vrushank Tipnis");
    await inViewport(page, page.getByRole("heading", { level: 1 }));
    await inViewport(page, page.getByRole("link", { name: "vrushank.works@gmail.com" }));
    await inViewport(page, page.getByRole("link", { name: "Download CV" }).first());
  });

  test("VT-3 greets and asks who you are", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-vt3-callout]")).toContainText("I'm VT-3");
    await expect(page.locator("[data-persona]")).toHaveCount(4);
  });

  test("choosing a persona gets a reply and opens a tailored briefing", async ({ page }) => {
    await page.goto("/");
    await page.locator('[data-persona="engineer"]').click();
    await expect(page.locator("[data-vt3-callout]")).toContainText("execution traces", { timeout: 8000 });
    await page.locator("[data-open-brief]").click();
    await expect(page).toHaveURL(/\/brief\?as=engineer/);
    await expect(page.locator('[data-brief-persona="engineer"]')).toHaveCount(1);
    await expect(page.locator('[data-brief-persona="none"]')).toHaveCount(0);
  });

  test("remembers a returning visitor", async ({ page }) => {
    await page.goto("/");
    await page.locator('[data-persona="researcher"]').click();
    await page.waitForTimeout(300);
    await page.goto("/");
    await expect(page.locator("[data-vt3-callout]")).toContainText("Welcome back", { timeout: 8000 });
    await expect(page.locator("[data-open-brief]")).toBeVisible();
  });

  test("3D body takes over on first interaction", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-vt3-body]")).toHaveAttribute("data-vt3-body", "svg");
    await page.mouse.move(300, 300);
    await page.mouse.move(600, 400);
    const hasWebGL = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
    if (hasWebGL) await expect(page.locator("[data-vt3-body]")).toHaveAttribute("data-vt3-body", "3d", { timeout: 10000 });
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("keeps the ink drawing, no canvas", async ({ page }) => {
      await page.goto("/");
      await page.mouse.move(300, 300);
      await page.waitForTimeout(1200);
      await expect(page.locator("canvas")).toHaveCount(0);
    });
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("persona choices are plain links", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vrushank Tipnis");
      await expect(page.locator('[data-persona="recruiter"]')).toHaveAttribute("href", "/brief?as=recruiter");
    });
  });
});

test.describe("briefing (/brief)", () => {
  test("every section has its plain and agent name", async ({ page }) => {
    await page.goto("/brief");
    for (const name of SECTIONS) await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
    await expect(page.getByText("execution traces")).toBeVisible();
  });

  test("recruiter briefing: industry first, with VT-3 notes", async ({ page }) => {
    await page.goto("/brief?as=recruiter");
    await expect(page.locator('[data-brief-persona="recruiter"]')).toHaveCount(1);
    await expect(page.locator('[data-brief-persona="none"]')).toHaveCount(0);
    const first = page.locator("[data-project]").first();
    await expect(first).toHaveAttribute("data-project", "agent-builder-platform");
    await expect(page.locator("[data-vt3-note]").first()).toContainText("Start here");
  });

  test("researcher briefing: research first", async ({ page }) => {
    await page.goto("/brief?as=researcher");
    await expect(page.locator('[data-brief-persona="researcher"]')).toHaveCount(1);
    await expect(page.locator('[data-brief-persona="none"]')).toHaveCount(0);
    await expect(page.locator("[data-project]").first()).toHaveAttribute("data-project", "rag-ids-integrity");
  });

  test("engineer briefing opens traces", async ({ page }) => {
    await page.goto("/brief?as=engineer");
    await expect(page.locator('[data-brief-persona="engineer"]')).toHaveCount(1);
    await expect(page.locator('[data-brief-persona="none"]')).toHaveCount(0);
    await expect(page.locator('[data-project="agent-builder-platform"] details')).toHaveAttribute("open", "");
  });

  test("dock shows what VT-3 knows, and forgets on request", async ({ page }) => {
    await page.goto("/brief?as=recruiter");
    await expect(page.locator('[data-brief-persona="recruiter"]')).toHaveCount(1);
    await expect(page.locator('[data-brief-persona="none"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Open what VT-3 knows about you" }).click();
    const panel = page.locator("[data-dock-panel]");
    await expect(panel).toContainText("Recruiter");
    await panel.getByRole("button", { name: "Forget me" }).click();
    await expect(panel).toContainText("not sure yet");
    expect(await page.evaluate(() => document.cookie)).not.toContain("vt3_persona=recruiter");
  });

  test("no broken in-page anchors", async ({ page }) => {
    await page.goto("/brief");
    const hrefs = await page.$$eval('a[href^="#"]', (as) => [...new Set(as.map((a) => a.getAttribute("href")!))]);
    expect(hrefs.length).toBeGreaterThan(20);
    for (const h of hrefs) expect(await page.locator(h).count(), `target for ${h}`).toBeGreaterThanOrEqual(1);
  });

  test("draft content never reaches production", async ({ page }) => {
    await page.goto("/brief");
    await expect(page.locator('[data-project="senselink"]')).toHaveCount(0);
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("full briefing is readable", async ({ page }) => {
      await page.goto("/brief");
      for (const name of SECTIONS) await expect(page.getByRole("heading", { level: 2, name }).first()).toBeVisible();
    });
  });
});

test("CV is downloadable", async ({ request }) => {
  const res = await request.get("/Vrushank_Tipnis_CV.pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("pdf");
});

for (const path of ["/", "/brief"]) {
  test(`${path}: no horizontal overflow`, async ({ page }) => {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test(`${path}: no serious or critical axe violations`, async ({ page }) => {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}
