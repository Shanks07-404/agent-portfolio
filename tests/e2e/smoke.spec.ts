import { expect, test } from "@playwright/test";

test("home renders agent boot block server-side", async ({ page }) => {
  const res = await page.goto("/");
  expect(res?.status()).toBe(200);
  await expect(page.getByTestId("boot")).toContainText("AGENT  vrushank-tipnis");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vrushank Tipnis");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("content is still present", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vrushank Tipnis");
  });
});
