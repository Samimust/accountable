import { test, expect, signIn, type Page } from "../support/auth";

// Collect console errors across a test; assert none at the end (criterion 8).
function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    // The browser logs a "Failed to load resource" line for every non-2xx
    // response, including the 409 the app raises and handles on a blocked
    // delete. That is expected API behaviour, not an application error.
    if (text.includes("Failed to load resource")) return;
    errors.push(text);
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}

/** dnd-kit needs real pointer movement with intermediate steps to activate. */
async function dragCardTo(page: Page, cardTestId: string, targetTestId: string) {
  const card = page.getByTestId(cardTestId);
  const target = page.getByTestId(targetTestId);
  const from = await card.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error("card or target not visible");

  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  // Move in steps so the PointerSensor's distance constraint triggers.
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 10, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2 + 4, { steps: 3 });
  await page.mouse.up();
}

test.describe("Accountable walkthrough", () => {
  // Reseed before each test so tests are independent of one another, then sign
  // in through the (stubbed) sign-in screen so the app is reachable. Sign-in
  // is offline — no real Supabase, no real password (see support/auth.ts).
  test.beforeEach(async ({ page, request }) => {
    await request.post("http://localhost:8000/api/test/reset");
    await signIn(page);
  });

  test("start → dashboard shows sample data on every screen", async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    // KPIs show real money and counts.
    await expect(page.getByText("Revenue won · 12 mo")).toBeVisible();
    await expect(page.getByText("Open pipeline")).toBeVisible();
    await expect(page.getByText("Expected revenue")).toBeVisible();
    // Charts and lists are present.
    await expect(page.getByRole("heading", { name: "Sales funnel" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Recent activity" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Follow-ups" })).toBeVisible();

    // Every section has data. Scope to the nav landmark with exact names so
    // in-content links (e.g. a deal named "Summit data pipeline") can't match.
    const nav = page.getByRole("complementary");
    for (const section of ["Organizations", "Contacts", "Deals"]) {
      await nav.getByRole("link", { name: section, exact: true }).click();
      await expect(page.getByRole("heading", { name: section })).toBeVisible();
      await expect(page.locator("table.data tbody tr").first()).toBeVisible();
    }
    await nav.getByRole("link", { name: "Pipeline", exact: true }).click();
    await expect(page.getByTestId("column-New")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("organizations: add, search, sort, edit, delete", async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/organizations");

    // Add
    await page.getByRole("button", { name: "+ New organization" }).click();
    await page.getByLabel("Name").fill("Zenith Partners");
    await page.getByLabel("Industry").fill("Consulting");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Zenith Partners")).toBeVisible();

    // Search narrows the list
    await page.getByLabel("Search organizations").fill("zenith");
    await expect(page.locator("table.data tbody tr")).toHaveCount(1);
    await page.getByLabel("Search organizations").fill("");

    // Sort by Name
    await page.getByRole("columnheader", { name: /Name/ }).click();
    await expect(page.locator("table.data tbody tr").first()).toBeVisible();

    // Edit
    const row = page.locator("tr", { hasText: "Zenith Partners" });
    await row.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Industry").fill("Advisory");
    await page.getByRole("button", { name: "Save" }).click();

    // Delete (empty org → allowed)
    await page
      .locator("tr", { hasText: "Zenith Partners" })
      .getByRole("button", { name: "Delete" })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Zenith Partners")).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("blocked delete shows the specific blockers", async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/organizations");

    // Brightwave Media has contacts and deals in the sample data.
    await page
      .locator("tr", { hasText: "Brightwave Media" })
      .getByRole("button", { name: "Delete" })
      .click();
    // Confirming the delete returns a 409; the dialog then shows the blockers.
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    const alert = page.getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).toContainText("can't be deleted");
    await expect(alert).toContainText(/contact/);
    await expect(alert).toContainText(/deal/);
    await expect(alert).toContainText("Reassign or delete those first");
    // Within the dialog the Delete button is gone; only Close remains.
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Delete" })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(page.getByText("Brightwave Media")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("filter contacts by status; detail pages show linked records", async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/contacts");

    // Filter to customers only.
    await page.getByRole("button", { name: "Customer", exact: true }).click();
    const statuses = page.locator("table.data tbody tr .badge");
    await expect(statuses.first()).toHaveText("Customer");
    const count = await statuses.count();
    for (let i = 0; i < count; i++) {
      await expect(statuses.nth(i)).toHaveText("Customer");
    }

    // Open a contact detail → shows organization + timeline.
    await page.getByRole("button", { name: "All", exact: true }).click();
    await page.getByText("Dana Osei").click();
    await expect(page.getByRole("heading", { name: "Dana Osei" })).toBeVisible();
    await expect(page.getByText("Timeline")).toBeVisible();
    await expect(page.getByText("Brightwave Media")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("pipeline: drag across columns changes stage, probability and totals; survives refresh", async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/pipeline");

    // Grab a deal in New ("Inventory add-on", 10%) and move it to Negotiation.
    const invCard = page.locator('[data-testid^="deal-card-"]', {
      hasText: "Inventory add-on",
    });
    await expect(invCard).toBeVisible();
    const boardBefore = await page.getByTestId("board-expected").textContent();
    const cardId = await invCard.getAttribute("data-testid");
    expect(cardId).toBeTruthy();

    await dragCardTo(page, cardId!, "column-Negotiation");

    // The card now sits in Negotiation and shows 75%.
    const negColumn = page.getByTestId("column-Negotiation");
    const movedCard = negColumn.locator('[data-testid^="deal-card-"]', {
      hasText: "Inventory add-on",
    });
    await expect(movedCard).toBeVisible();
    await expect(movedCard).toContainText("75%");

    // Board expected revenue changed.
    await expect(page.getByTestId("board-expected")).not.toHaveText(
      boardBefore ?? "",
    );

    // Survives a refresh (board_position + stage persisted).
    await page.reload();
    const negAfter = page
      .getByTestId("column-Negotiation")
      .locator('[data-testid^="deal-card-"]', { hasText: "Inventory add-on" });
    await expect(negAfter).toBeVisible();
    await expect(negAfter).toContainText("75%");

    // And the deals table shows the new stage + probability.
    await page.goto("/deals");
    const dealRow = page.locator("tr", { hasText: "Inventory add-on" });
    await expect(dealRow).toContainText("Negotiation");
    await expect(dealRow).toContainText("75%");

    expect(errors).toEqual([]);
  });

  test("pipeline: reorder within a column survives refresh", async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/pipeline");

    const col = page.getByTestId("column-Proposal");
    // Wait for the board to render before reading the column.
    await expect(col.locator('[data-testid^="deal-card-"]').first()).toBeVisible();
    const cardsBefore = await col
      .locator('[data-testid^="deal-card-"] .cn')
      .allTextContents();
    expect(cardsBefore.length).toBeGreaterThanOrEqual(2);

    // Drag the first card onto the last card in the same column.
    const firstId = await col
      .locator('[data-testid^="deal-card-"]')
      .first()
      .getAttribute("data-testid");
    const lastId = await col
      .locator('[data-testid^="deal-card-"]')
      .last()
      .getAttribute("data-testid");
    await dragCardTo(page, firstId!, lastId!);

    const cardsAfter = await page
      .getByTestId("column-Proposal")
      .locator('[data-testid^="deal-card-"] .cn')
      .allTextContents();
    expect(cardsAfter).not.toEqual(cardsBefore);

    await page.reload();
    const reloadedCol = page.getByTestId("column-Proposal");
    await expect(reloadedCol.locator('[data-testid^="deal-card-"]').first()).toBeVisible();
    const cardsReload = await reloadedCol
      .locator('[data-testid^="deal-card-"] .cn')
      .allTextContents();
    expect(cardsReload).toEqual(cardsAfter);

    expect(errors).toEqual([]);
  });

  test("add a deal into a column starts at that stage", async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/pipeline");

    await page
      .getByTestId("column-Qualified")
      .getByRole("button", { name: "+ Add deal" })
      .click();
    await page.getByLabel("Name").fill("Column-added deal");
    // Organization + contact are required.
    await page.getByLabel("Organization").selectOption({ label: "Atlas Foods" });
    await page.getByLabel("Primary contact").selectOption({ index: 1 });
    await page.getByLabel("Value (USD)").fill("12000");
    await page.getByRole("button", { name: "Save" }).click();

    const card = page
      .getByTestId("column-Qualified")
      .locator('[data-testid^="deal-card-"]', { hasText: "Column-added deal" });
    await expect(card).toBeVisible();
    await expect(card).toContainText("25%"); // Qualified default

    expect(errors).toEqual([]);
  });

  test("late deals stand out", async ({ page }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/pipeline");
    // At least one late card shows the Late tag.
    await expect(page.locator(".card.late").first()).toBeVisible();
    await expect(page.locator(".card.late .late-tag").first()).toBeVisible();

    await page.goto("/deals");
    // The deals table marks late rows.
    await expect(page.locator("tr.late-row").first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("log activity + follow-up → timeline newest-first + dashboard task", async ({
    page,
  }) => {
    const errors = trackConsoleErrors(page);
    await page.goto("/deals");
    await page.getByText("Platform migration").click();
    await expect(page.getByRole("heading", { name: /Platform migration/ })).toBeVisible();

    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByLabel("Type").selectOption("call");
    await page.getByLabel("Description").fill("Walkthrough test call");
    // Follow-up far in the future so it lands in "upcoming".
    await page.getByLabel("Follow-up date (optional)").fill("2099-01-15");
    await page.getByRole("button", { name: "Save" }).click();

    // Appears at the top of the timeline (newest first).
    const firstItem = page.locator(".timeline li").first();
    await expect(firstItem).toContainText("Walkthrough test call");

    // Shows on the dashboard follow-ups list.
    await page.goto("/");
    await expect(page.locator(".tasks").getByText("Walkthrough test call")).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("mark a deal Won → dashboard updates", async ({ page }) => {
    const errors = trackConsoleErrors(page);

    // Read the dashboard KPIs before.
    await page.goto("/");
    const pipelineBefore = await page
      .locator(".kpi", { hasText: "Open pipeline" })
      .locator(".val")
      .textContent();
    const revenueBefore = await page
      .locator(".kpi", { hasText: "Revenue won" })
      .locator(".val")
      .textContent();

    // Give the deal a close date in the current month, so winning it lands in
    // the current trailing-12-month revenue bucket, then mark it Won.
    const today = new Date();
    const closeThisMonth = `${today.getFullYear()}-${String(
      today.getMonth() + 1,
    ).padStart(2, "0")}-01`;

    await page.goto("/deals");
    await page
      .locator("tr", { hasText: "Enterprise license" })
      .getByRole("button", { name: "Edit" })
      .click();
    await page.getByLabel("Close date").fill(closeThisMonth);
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();

    await page.getByText("Enterprise license").click();
    await page.getByRole("button", { name: "Won", exact: true }).click();
    await expect(page.getByText("Moved from Negotiation to Won")).toBeVisible();

    // The dashboard reflects the win: the deal left the open pipeline, and
    // revenue won over the trailing 12 months went up.
    await page.goto("/");
    const pipelineAfter = await page
      .locator(".kpi", { hasText: "Open pipeline" })
      .locator(".val")
      .textContent();
    const revenueAfter = await page
      .locator(".kpi", { hasText: "Revenue won" })
      .locator(".val")
      .textContent();
    expect(pipelineAfter).not.toEqual(pipelineBefore);
    expect(revenueAfter).not.toEqual(revenueBefore);

    expect(errors).toEqual([]);
  });
});
