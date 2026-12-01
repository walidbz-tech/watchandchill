import { expect, test } from "@playwright/test";
import { FAKE_USER_ID, commentRow, libraryRow, loginAsFakeUser, mockDiscussion, mockPublicApis } from "./fixtures";

// Un PNG 1x1
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

test.beforeEach(async ({ page }) => {
  await mockPublicApis(page);
  await loginAsFakeUser(page, [libraryRow({ id: 1, status: "watching" })]);
});

test("signed-out visitors are asked to sign in to see comments", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await mockPublicApis(page);
  await page.goto("/tv/1");
  await expect(page.getByRole("heading", { name: "Discussion" })).toBeVisible();
  await expect(page.getByText("to read and write comments")).toBeVisible();
  await context.close();
});

test("you can add, edit and delete a comment on a show", async ({ page }) => {
  await mockDiscussion(page);
  await page.goto("/tv/1");

  await page.getByPlaceholder("What do you think of Test Show?").fill("Great pilot");
  await page.getByRole("button", { name: "Post" }).click();
  await expect(page.getByText("Great pilot")).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Edit comment").fill("Great pilot, wow");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Great pilot, wow")).toBeVisible();
  await expect(page.getByText(/edited/)).toBeVisible();

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Great pilot, wow")).toHaveCount(0);
  await expect(page.getByText("No comments yet")).toBeVisible();
});

test("you can reply to a friend's comment and react like on Messenger", async ({ page }) => {
  await mockDiscussion(page, [commentRow({ id: 1, body: "Best show ever" })]);
  await page.goto("/tv/1");

  await expect(page.getByText("Best show ever")).toBeVisible();
  await expect(page.getByText("alice", { exact: true })).toBeVisible();

  // Réaction : choisir, la voir apparaître, changer, retirer
  await page.getByRole("button", { name: "React", exact: true }).click();
  await page.getByRole("button", { name: "React with heart" }).click();
  await expect(page.getByRole("button", { name: "heart 1" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Reacted ❤️" }).click();
  await page.getByRole("button", { name: "React with laughing" }).click();
  await expect(page.getByRole("button", { name: "laughing 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "heart 1" })).toHaveCount(0);
  await page.getByRole("button", { name: "laughing 1" }).click();
  await expect(page.getByRole("group", { name: "Reactions" })).toHaveCount(0);

  // Réponse
  await page.getByRole("button", { name: "Reply" }).click();
  await page.getByPlaceholder("Reply to alice…").fill("Totally agree");
  await page.getByRole("button", { name: "Reply", exact: true }).last().click();
  await expect(page.getByText("Totally agree")).toBeVisible();
});

test("each episode has its own comment thread", async ({ page }) => {
  await mockDiscussion(page, [commentRow({ id: 1, body: "Show-level thought" })]);
  await page.goto("/tv/1");

  await page.getByRole("button", { name: "Comments on S1E1" }).click();
  await page.getByPlaceholder("Comment on S1E1…").fill("This pilot rocks");
  await page.getByRole("button", { name: "Post" }).last().click();

  await expect(page.getByText("This pilot rocks")).toBeVisible();
  await expect(page.getByRole("button", { name: "Comments on S1E1" })).toContainText("1");
  await expect(page.getByRole("button", { name: "Comments on S1E2" })).not.toContainText("1");
  // le commentaire de l'épisode n'apparaît pas dans la discussion du titre, et inversement
  await expect(page.getByText("Show-level thought")).toHaveCount(1);
});

test("you can attach an image or GIF to a comment", async ({ page }) => {
  const db = await mockDiscussion(page);
  await page.goto("/tv/1");

  await page.getByLabel("Choose an image or GIF").first().setInputFiles({ name: "pic.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByAltText("Selected image preview")).toBeVisible();
  await page.getByRole("button", { name: "Post" }).click();

  await expect(page.getByAltText("Attached image")).toBeVisible();
  expect(db.uploads).toHaveLength(1);
  expect(db.uploads[0].path.startsWith(`${FAKE_USER_ID}/`)).toBe(true);

  const gif = Buffer.from("R0lGODlhAQABAAAAACw=", "base64");
  await page.getByLabel("Choose an image or GIF").first().setInputFiles({ name: "fun.gif", mimeType: "image/gif", buffer: gif });
  await page.getByPlaceholder("What do you think of Test Show?").fill("with a gif");
  await page.getByRole("button", { name: "Post" }).click();
  await expect(page.getByText("with a gif")).toBeVisible();
  expect(db.uploads.at(-1)?.path.endsWith(".gif")).toBe(true);
});

test("a file that is not an image is refused", async ({ page }) => {
  await mockDiscussion(page);
  await page.goto("/tv/1");
  await page.getByLabel("Choose an image or GIF").first().setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") });
  await expect(page.getByRole("alert")).toContainText("JPG, PNG, WebP or GIF");
});

test.describe("voice messages", () => {
  test.use({
    permissions: ["microphone"],
    launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  });

  test("you can record and send a voice message", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "fake microphone is a Chromium flag");
    const db = await mockDiscussion(page);
    await page.goto("/tv/1");

    await page.getByRole("button", { name: "Record a voice message" }).click();
    await expect(page.getByText(/Recording 0:0/)).toBeVisible();
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: "Stop" }).click();
    await expect(page.getByLabel("Voice message preview")).toBeVisible();

    await page.getByRole("button", { name: "Post" }).click();
    await expect(page.getByLabel("Voice message", { exact: true })).toBeVisible();
    expect(db.uploads.some((u) => u.path.endsWith(".webm"))).toBe(true);
  });
});
