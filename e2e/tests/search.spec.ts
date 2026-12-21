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

const searchBox = (page: Page) => page.getByRole("combobox", { name: "Search" });
const results = (page: Page) => page.locator("#searchbox-results");

/** Type a query and return the matching result option by its name. */
async function searchFor(page: Page, term: string, name: string) {
  await searchBox(page).fill("");
  await searchBox(page).fill(term);
  const option = results(page).getByRole("option", { name });
  await expect(option).toBeVisible();
  return option;
}

test.describe("top-bar search", () => {
  test.beforeEach(async ({ page, request }) => {
    await request.post("http://localhost:8000/api/test/reset");
    await signIn(page);
  });

  test("finds an organization, a contact and a deal, and opens one", async ({ page }) => {
    const errors = trackConsoleErrors(page);

    // An organization from the seed data.
    await searchFor(page, "brightwave", "Brightwave Media");
    // A contact.
    await searchFor(page, "dana", "Dana Osei");
    // A deal — and open it, landing on its detail page.
    const deal = await searchFor(page, "platform migration", "Platform migration");
    await deal.click();
    await expect(page.getByRole("heading", { name: /Platform migration/ })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("ignores case and matches a substring of the name", async ({ page }) => {
    const errors = trackConsoleErrors(page);

    // Upper-case, mid-name substring still finds the organization.
    await searchFor(page, "WAVE", "Brightwave Media");

    expect(errors).toEqual([]);
  });
});
