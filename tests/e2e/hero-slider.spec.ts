import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const slider = (page: Page) => page.getByTestId("hero-slider");

test.describe("home hero banner slider", () => {
  test("full-screen banner with glass panel, title, button, arrows, dashes and scroll cue under a transparent header", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    const s = slider(page);
    const first = s.locator('[data-slide="1"]');
    await expect(first.locator("h2")).toBeVisible();
    await expect(first.getByRole("link", { name: /shop now|click here/i })).toBeVisible();
    await expect(first.locator(".hero-banner__glass")).toBeVisible();
    await expect(s.locator(".hero-banner__scroll")).toBeVisible();

    // The hero starts at the very top of the page, behind a transparent header.
    const box = (await s.boundingBox())!;
    expect(box.y).toBeLessThanOrEqual(1);
    expect(box.height).toBeGreaterThanOrEqual(880);
    const header = page.locator("[data-site-header]");
    await expect(header).toHaveAttribute("data-overlay", "");
    await expect(page.getByTestId("header-outlets")).toBeVisible();
    await page.mouse.wheel(0, 600);
    await expect(header).not.toHaveAttribute("data-overlay", "");
  });

  test("arrows, dashes and keys change banners; hidden banners are not focusable", async ({ page }) => {
    await page.goto("/");
    const s = slider(page);
    await expect(s).toHaveAttribute("data-active-slide", "1");
    const count = await s.locator("[data-slide]").count();
    expect(count).toBeGreaterThan(1);
    await expect(s.locator('[data-slide="2"]')).toHaveAttribute("inert", "");

    await s.getByRole("button", { name: "Next slide" }).click();
    await expect(s).toHaveAttribute("data-active-slide", "2");
    await expect(s.locator('[data-slide="2"] h2')).toBeVisible();

    await s.getByRole("button", { name: "Previous slide" }).click();
    await expect(s).toHaveAttribute("data-active-slide", "1");
    await s.getByRole("button", { name: new RegExp(`^Show slide ${count}:`) }).click();
    await expect(s).toHaveAttribute("data-active-slide", String(count));

    await s.getByRole("button", { name: "Next slide" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(s).toHaveAttribute("data-active-slide", "1");
  });

  test("plays on its own and pauses while hovered", async ({ page }) => {
    await page.goto("/");
    const s = slider(page);
    await page.mouse.move(5, 890);
    await expect(s).toHaveAttribute("data-active-slide", "2", { timeout: 15_000 });
    await s.hover({ position: { x: 700, y: 300 } });
    const at = await s.getAttribute("data-active-slide");
    await page.waitForTimeout(8000);
    await expect(s).toHaveAttribute("data-active-slide", at!);
  });

  test("reduced motion: no autoplay, still navigable, no serious a11y issues", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    const s = slider(page);
    await expect(s.locator(".hero-banner__dash-fill")).toHaveCount(0);
    await s.getByRole("button", { name: "Next slide" }).click();
    await expect(s).toHaveAttribute("data-active-slide", "2");
    const r = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"] })
      .include('[data-testid="hero-slider"]')
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await ctx.close();
  });

  test("phone: banner text sits at the bottom and nothing scrolls sideways", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const s = slider(page);
    await expect(s.locator('[data-slide="1"] h2')).toBeVisible();
    await expect(s.getByRole("button", { name: "Next slide" })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
