import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const slider = (page: Page) => page.getByTestId("hero-slider");

test.describe("home hero slider", () => {
  test("arrows, dots and keys turn the slides in 3D; hidden slides are not focusable", async ({ page }) => {
    await page.goto("/");
    const s = slider(page);
    await expect(s).toHaveAttribute("data-active-slide", "1");
    const count = await s.locator("[data-slide]").count();
    expect(count).toBeGreaterThan(1);
    await expect(s.locator('[data-slide="2"]')).toHaveAttribute("inert", "");

    await s.getByRole("button", { name: "Next slide" }).click();
    await expect(s).toHaveAttribute("data-active-slide", "2");
    // Mid-turn both faces are on screen.
    await expect(s.locator("[data-leaving]")).toHaveCount(1);
    await expect(s.locator("[data-leaving]")).toHaveCount(0, { timeout: 5000 });

    await s.getByRole("button", { name: "Previous slide" }).click();
    await expect(s).toHaveAttribute("data-active-slide", "1");
    await s.getByRole("button", { name: `Show slide ${count}` }).click();
    await expect(s).toHaveAttribute("data-active-slide", String(count));

    await s.getByRole("button", { name: "Next slide" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(s).toHaveAttribute("data-active-slide", "1");
  });

  test("plays on its own and the pause button stops it", async ({ page }) => {
    await page.goto("/");
    const s = slider(page);
    await page.mouse.move(5, 5);
    await expect(s).toHaveAttribute("data-active-slide", "2", { timeout: 15_000 });
    await s.getByRole("button", { name: "Pause slideshow" }).click();
    await page.mouse.move(5, 5);
    const at = await s.getAttribute("data-active-slide");
    await page.waitForTimeout(7000);
    await expect(s).toHaveAttribute("data-active-slide", at!);
    await expect(s.getByRole("button", { name: "Play slideshow" })).toBeVisible();
  });

  test("reduced motion: no autoplay, still navigable, no serious a11y issues", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto("/");
    const s = slider(page);
    await expect(s.getByRole("button", { name: "Pause slideshow" })).toHaveCount(0);
    await s.getByRole("button", { name: "Next slide" }).click();
    await expect(s).toHaveAttribute("data-active-slide", "2");
    const r = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"] })
      .include('[data-testid="hero-slider"]')
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
    await ctx.close();
  });
});
