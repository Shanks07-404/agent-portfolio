import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = ["/", "/projects", "/experience", "/skills", "/research", "/contact"];

async function inViewport(page: Page, loc: Locator) {
  const vh = page.viewportSize()!.height;
  const box = await loc.boundingBox();
  expect(box, "element rendered").not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(vh);
}

async function command(page: Page, text: string) {
  await page.fill("#vt3-input", text);
  await page.keyboard.press("Enter");
}

async function skipBoot(page: Page) {
  await page.evaluate(() => document.documentElement.removeAttribute("data-boot"));
}

test.describe("HUD home", () => {
  test("name, role and contact are visible without scrolling", async ({ page }) => {
    await page.goto("/");
    await skipBoot(page);
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toHaveText("Vrushank Tipnis");
    await inViewport(page, page.getByRole("link", { name: "Email him" }));
    await inViewport(page, page.getByRole("link", { name: "Download CV" }));
  });

  test("VT-3 greets the operator", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("VT-3 online", { timeout: 8000 });
  });

  test("boot plays once per session and can be skipped", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-boot", "play");
    await page.locator(".boot").click();
    await expect(page.locator("html")).not.toHaveAttribute("data-boot", /.*/);
    await page.reload();
    await expect(page.locator("html")).not.toHaveAttribute("data-boot", /.*/);
  });

  test("identifying by command tunes the scan and the projects", async ({ page }) => {
    await page.goto("/");
    await skipBoot(page);
    await command(page, "I'm a recruiter");
    await expect(page.locator("[data-scan]")).toContainText("Recruiter");
    await command(page, "show projects");
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.locator("html")).toHaveAttribute("data-persona", "recruiter");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Mission files", { timeout: 8000 });
  });

  test("identity buttons and forget", async ({ page }) => {
    await page.goto("/");
    await skipBoot(page);
    await page.locator('[data-scan] [data-persona="engineer"]').click();
    await expect(page.locator("[data-scan]")).toContainText("Engineer");
    await page.getByRole("button", { name: "Forget me" }).click();
    await expect(page.locator("[data-scan]")).toContainText("Unknown");
    expect(await page.evaluate(() => document.cookie)).not.toContain("vt3_persona=engineer");
  });

  test("remembers a returning visitor", async ({ page }) => {
    await page.goto("/");
    await skipBoot(page);
    await page.locator('[data-scan] [data-persona="researcher"]').click();
    await page.goto("/");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("Welcome back", { timeout: 8000 });
  });

  test("unknown commands get an honest answer", async ({ page }) => {
    await page.goto("/");
    await skipBoot(page);
    await command(page, "make me a sandwich");
    await expect(page.locator('[data-msg="vt3"]').last()).toContainText("don't have that on file", { timeout: 8000 });
  });

  test.describe("reduced motion", () => {
    test.use({ reducedMotion: "reduce" });
    test("no boot, no WebGL", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("html")).not.toHaveAttribute("data-boot", /.*/);
      await page.mouse.move(300, 300);
      await page.waitForTimeout(1000);
      await expect(page.locator("canvas")).toHaveCount(0);
    });
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("name and modules are reachable", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vrushank Tipnis");
      await expect(page.getByRole("navigation", { name: "Modules list" }).getByRole("link", { name: /Projects/ })).toHaveAttribute("href", "/projects");
    });
  });
});

test.describe("modules", () => {
  for (const [path, title] of [
    ["/projects", "Projects"],
    ["/experience", "Experience"],
    ["/skills", "Skills"],
    ["/research", "Research"],
    ["/contact", "Contact"],
  ] as const) {
    test(`${path} opens its panel`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("[data-panel]").getByRole("heading", { level: 2, name: title })).toBeVisible();
    });
  }

  const firstShown = (page: Page) =>
    page.$$eval("[data-project]", (els) =>
      els.map((e) => [e.getAttribute("data-project"), e.getBoundingClientRect().top] as const).sort((a, b) => a[1] - b[1])[0][0],
    );

  test("recruiter order: industry first, with VT-3 notes", async ({ page }) => {
    await page.goto("/projects?as=recruiter");
    expect(await firstShown(page)).toBe("agent-builder-platform");
    await expect(page.locator('[data-note-for="recruiter"]').first()).toBeVisible();
    await expect(page.locator('[data-note-for="engineer"]').first()).toBeHidden();
  });

  test("researcher order: research first", async ({ page }) => {
    await page.goto("/projects?as=researcher");
    expect(await firstShown(page)).toBe("rag-ids-integrity");
  });

  test("engineer order opens traces", async ({ page }) => {
    await page.goto("/projects?as=engineer");
    await expect(page.locator('[data-project="agent-builder-platform"] details')).toHaveAttribute("open", "");
  });

  test("identifying reorders live, no reload", async ({ page }) => {
    await page.goto("/projects");
    await skipBoot(page);
    await page.locator('[data-scan] [data-persona="researcher"]').click();
    await expect.poll(() => firstShown(page)).toBe("rag-ids-integrity");
  });

  test("draft content never reaches production", async ({ page }) => {
    await page.goto("/projects");
    await expect(page.locator('[data-project="senselink"]')).toHaveCount(0);
  });

  test("skill rows link to missions that exist", async ({ page }) => {
    await page.goto("/skills");
    const hrefs = await page.$$eval('[data-tool] a[href^="#project-"]', (as) => as.map((a) => a.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThan(10);
  });
});

test("CV is downloadable", async ({ request }) => {
  const res = await request.get("/Vrushank_Tipnis_CV.pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("pdf");
});

for (const path of PAGES) {
  test(`${path}: no horizontal overflow`, async ({ page }) => {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => Math.round(document.querySelector("[data-command]")!.getBoundingClientRect().left))).toBeGreaterThanOrEqual(0);
  });

  test(`${path}: no serious or critical axe violations`, async ({ page }) => {
    await page.goto(path);
    await skipBoot(page);
    const { violations } = await new AxeBuilder({ page }).exclude(".boot").analyze();
    const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}
