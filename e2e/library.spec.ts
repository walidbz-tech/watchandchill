import { expect, test } from "@playwright/test";
import { libraryRow, loginAsFakeUser, mockPublicApis } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await mockPublicApis(page);
});

test("my list groups titles by status and shows ratings and next episode", async ({ page }) => {
  await loginAsFakeUser(page, [
    libraryRow({ id: 1, status: "watching" }),
    libraryRow({ id: 2, kind: "anime", external_id: 10, title: "Test Anime", status: "completed", rating: 9 }),
  ]);
  await page.goto("/library");

  await expect(page.getByRole("heading", { name: /Watching/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Completed/ })).toBeVisible();
  await expect(page.getByText("★ 9/10")).toBeVisible();
  await expect(page.getByText("Next: S1E1")).toBeVisible();
});

test("setting a status from the show page adds it to the list", async ({ page }) => {
  const db = await loginAsFakeUser(page);
  await page.goto("/tv/1");

  await page.getByRole("button", { name: "Watching", exact: true }).click();
  await expect(page.getByRole("button", { name: "Watching", exact: true })).toHaveClass(/primary/);
  expect(db.library).toHaveLength(1);
  expect(db.library[0].status).toBe("watching");
});

test("ticking an episode updates progress and moves the title to Watching", async ({ page }) => {
  const db = await loginAsFakeUser(page);
  await page.goto("/tv/1");

  await page.getByRole("checkbox").first().check();

  await expect(page.getByText(/Watched 1 \/ 2 aired/)).toBeVisible();
  await expect(page.getByText(/Next up:/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Watching", exact: true })).toHaveClass(/primary/);
  expect(db.watched).toHaveLength(1);
});

test("upcoming episodes cannot be ticked", async ({ page }) => {
  await loginAsFakeUser(page);
  await page.goto("/tv/1");
  const boxes = page.getByRole("checkbox");
  await expect(boxes).toHaveCount(3);
  await expect(boxes.nth(2)).toBeDisabled();
});

test("calendar page offers Google and Apple subscription links", async ({ page }) => {
  await mockPublicApis(page);
  await loginAsFakeUser(page);
  await page.goto("/calendar");
  await page.getByText("Add to Google or Apple Calendar").click();

  const apple = page.getByRole("link", { name: "Add to Apple Calendar" });
  await expect(apple).toHaveAttribute("href", /^webcal:\/\/.*\/functions\/v1\/calendar-feed\?t=a{32}$/);
  const google = page.getByRole("link", { name: "Add to Google Calendar" });
  await expect(google).toHaveAttribute("href", /^https:\/\/calendar\.google\.com\/calendar\/r\?cid=webcal/);
  await expect(page.getByLabel("Calendar link")).toHaveValue(/^https:\/\/.*calendar-feed\?t=a{32}$/);

  await page.getByRole("button", { name: "Create a new link" }).click();
  await page.getByRole("button", { name: "Confirm new link" }).click();
  await expect(page.getByLabel("Calendar link")).toHaveValue(/t=b{32}$/);
});
