import { test, expect, type Page } from "@playwright/test";

// Collect console errors across a test; assert none at the end.
function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (text.includes("Failed to load resource")) return;
    errors.push(text);
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

const html = (page: Page) => page.locator("html");

/** The page background colour, read live so we assert the mode actually paints. */
function pageBackground(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

test.describe("dark mode toggle", () => {
  test("toggles, persists across reload, and toggles back", async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/");

    // Lands in light by default.
    await expect(html(page)).not.toHaveAttribute("data-theme", "dark");
    const lightBg = await pageBackground(page);

    // Toggle to dark: the attribute and the painted background both follow.
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    const darkBg = await pageBackground(page);
    expect(darkBg).not.toEqual(lightBg);

    // Reload: the choice is remembered.
    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    expect(await pageBackground(page)).toEqual(darkBg);

    // Toggle back to light and confirm it sticks after another reload.
    await page.getByRole("button", { name: "Switch to light mode" }).click();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    expect(await pageBackground(page)).toEqual(lightBg);

    expect(errors).toEqual([]);
  });
});
