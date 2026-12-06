import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("home page colour drop", () => {
  test("a swatch floods the stage, the split line drags and the index links to the colour", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Essential only" }).click();
    const section = page.locator("#colour-drop");
    const stage = section.getByTestId("colour-stage");
    await stage.scrollIntoViewIfNeeded();
    await expect(section.getByRole("heading", { name: /Pick a colour/i })).toBeVisible();

    const swatches = stage.getByRole("group", { name: "Colours" }).getByRole("button");
    await expect(swatches).toHaveCount(5);
    await expect(swatches.first()).toHaveAttribute("aria-pressed", "true");
    const first = await stage.getAttribute("data-colour");

    await swatches.nth(2).click();
    await expect(swatches.nth(2)).toHaveAttribute("aria-pressed", "true");
    await expect(stage).not.toHaveAttribute("data-colour", first!);
    await expect(stage.getByTestId("colour-counter")).toHaveText("03 / 05");
    // The flood layer settles back to a single background.
    await expect(stage.locator(".cd-flood")).toHaveCount(0, { timeout: 10_000 });

    await stage.getByRole("button", { name: "Next colour" }).click();
    await expect(stage.getByTestId("colour-counter")).toHaveText("04 / 05");
    await stage.getByRole("button", { name: "Turn it around" }).click();
    await expect(stage.getByRole("button", { name: "Show the front" })).toHaveAttribute("aria-pressed", "true");

    const split = section.getByTestId("colour-split");
    await split.evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await expect(split).toBeInViewport({ ratio: 0.9 });
    const slider = split.getByRole("slider", { name: "Colour split position" });
    await expect(slider).toHaveAttribute("aria-valuenow", "50");
    await slider.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(slider).toHaveAttribute("aria-valuenow", "42");
    // Wait for any smooth scroll to settle before grabbing the handle.
    let box = (await slider.boundingBox())!;
    await expect.poll(async () => {
      const now = (await slider.boundingBox())!;
      const still = now.y === box.y;
      box = now;
      return still;
    }).toBe(true);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 200, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => Number(await slider.getAttribute("aria-valuenow"))).toBeGreaterThan(50);
    // Each half sells its own colour: Add to bag with live stock, else a link to choose a size.
    await expect(split.getByRole("button", { name: "Add to bag" }).or(split.getByRole("link", { name: "Choose a size" })).first()).toBeVisible();

    const index = section.getByTestId("colour-index");
    await index.scrollIntoViewIfNeeded();
    const rows = index.getByRole("listitem").getByRole("link");
    await expect(rows).toHaveCount(5);
    await rows.nth(1).hover();
    await expect(rows.nth(1)).toHaveAttribute("data-hot", "true");
    await expect(rows.nth(1)).toHaveAttribute("href", /^\/product\/[a-z0-9-]+\?color=/);

    const results = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]["page"] }).include("#colour-drop").analyze();
    expect(results.violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);
  });

  test("the detail scroll steps through four close-ups", async ({ page }) => {
    test.slow();
    await page.goto("/");
    const details = page.getByTestId("colour-details");
    await details.scrollIntoViewIfNeeded();
    const top = await details.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    const height = await details.evaluate((el) => (el as HTMLElement).offsetHeight);
    expect(height).toBeGreaterThan(2000);
    await page.evaluate((y) => window.scrollTo(0, y), top + (height - 800) * 0.3);
    await expect(details).not.toHaveAttribute("data-step", "0", { timeout: 15_000 });
    await expect(details.getByText(/0[1-4] \/ 04/).first()).toBeVisible();
  });

  // Needs published products (the seeded local database), not the demo fallback.
  test("a colour link opens the product page on that colour", async ({ page }) => {
    await page.goto("/");
    const href = await page.getByTestId("colour-index").getByRole("listitem").nth(1).getByRole("link").getAttribute("href");
    const colour = decodeURIComponent(href!.split("?color=")[1]!);
    await page.goto(href!);
    await expect(page.getByRole("radio", { name: colour, exact: true })).toBeChecked();
  });
});
