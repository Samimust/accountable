import { test, expect, signIn, type Page } from "../support/auth";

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

/** Open the user menu and pick a theme option by its label. */
async function chooseTheme(page: Page, label: "Light" | "Dark" | "System") {
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitemradio", { name: label }).click();
}

test.describe("user menu theme", () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page);
  });

  test("choosing dark persists across reload and can be set back to light", async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);

    // Lands in light by default.
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    const lightBg = await pageBackground(page);

    // Choose Dark from the menu: the attribute and painted background both follow.
    await chooseTheme(page, "Dark");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    const darkBg = await pageBackground(page);
    expect(darkBg).not.toEqual(lightBg);

    // Reload: the choice is remembered (per-browser persistence).
    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");
    expect(await pageBackground(page)).toEqual(darkBg);

    // Back to light, and it sticks after another reload.
    await chooseTheme(page, "Light");
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "light");
    expect(await pageBackground(page)).toEqual(lightBg);

    expect(errors).toEqual([]);
  });

  test("System resolves to the device setting and survives a reload", async ({ page }) => {
    const errors = trackConsoleErrors(page);

    // Device prefers dark; choosing System resolves to dark.
    await page.emulateMedia({ colorScheme: "dark" });
    await chooseTheme(page, "System");
    await expect(html(page)).toHaveAttribute("data-theme", "dark");

    // The System *preference* (not a frozen light/dark) survives a reload: with
    // the device still dark, it resolves to dark on load again.
    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "dark");

    // It is genuinely following the device, not a stored concrete mode: flip
    // the device to light, reload, and System now resolves to light.
    await page.emulateMedia({ colorScheme: "light" });
    await page.reload();
    await expect(html(page)).toHaveAttribute("data-theme", "light");

    // (The live, no-reload reaction to a device change while the app is open is
    // covered deterministically by the theme hook's unit test, which Playwright's
    // emulateMedia cannot drive reliably against an already-queried MediaQueryList.)

    expect(errors).toEqual([]);
  });

  test("sign out returns to the sign-in screen", async ({ page }) => {
    const errors = trackConsoleErrors(page);

    await page.getByRole("button", { name: /Account menu/ }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();

    // Back on the sign-in gate: the sign-in form is shown and the app is gone.
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("complementary")).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
