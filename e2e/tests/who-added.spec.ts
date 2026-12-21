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

test.describe("detail pages show who added the record", () => {
  test.beforeEach(async ({ page, request }) => {
    await request.post("http://localhost:8000/api/test/reset");
    await signIn(page);
  });

  test("a seeded record shows the seeding user, a new one shows me", async ({ page }) => {
    const errors = trackConsoleErrors(page);

    // A seeded organization: created_by is the fixed seed-user id, shown as a
    // short, stable label (not a blank).
    await page.goto("/organizations");
    await page.getByRole("link", { name: "Brightwave Media" }).click();
    const seededAddedBy = page.getByTestId("added-by");
    await expect(seededAddedBy).toBeVisible();
    await expect(seededAddedBy).not.toBeEmpty();
    await expect(seededAddedBy).toContainText("user-seed");

    // A record I add while signed in is stamped from my token; its detail page
    // shows my own name (the stubbed session's display name).
    await page.goto("/organizations");
    await page.getByRole("button", { name: "+ New organization" }).click();
    await page.getByLabel("Name").fill("Zenith Partners");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByRole("link", { name: "Zenith Partners" }).click();
    await expect(page.getByTestId("added-by")).toHaveText("E2E Tester");

    expect(errors).toEqual([]);
  });
});
