import { expect, test } from "@playwright/test";
import {
  FAKE_USER_ID,
  FRIEND_ID,
  activityRow,
  libraryRow,
  loginAsFakeUser,
  mockPublicApis,
  mockSocial,
} from "./fixtures";

const me = { id: FAKE_USER_ID, username: "tester" };
const alice = { id: FRIEND_ID, username: "alice" };
const friendship = { id: 1, user_low: FAKE_USER_ID, user_high: FRIEND_ID };

test.beforeEach(async ({ page }) => {
  await mockPublicApis(page);
});

test("activity feed shows a friend's activity and lets you like it", async ({ page }) => {
  await loginAsFakeUser(page);
  const db = await mockSocial(page, {
    profiles: [me, alice],
    friendships: [friendship],
    activity: [activityRow({ id: 1, user_id: FRIEND_ID, type: "status", status: "watching" })],
  });
  await page.goto("/feed");

  await expect(page.getByText("alice")).toBeVisible();
  await expect(page.getByText(/started watching/)).toBeVisible();

  await page.getByRole("button", { name: "♥ 0" }).click();
  await expect(page.getByRole("button", { name: "♥ 1" })).toBeVisible();
  expect(db.calls).toContain("like:1");
});

test("feed describes grouped episodes and ratings", async ({ page }) => {
  await loginAsFakeUser(page);
  await mockSocial(page, {
    profiles: [me, alice],
    friendships: [friendship],
    activity: [
      activityRow({ id: 1, type: "episodes", season: 1, episode: 5, episode_count: 3 }),
      activityRow({ id: 2, type: "rating", rating: 9, external_id: 10, kind: "anime", title: "Test Anime" }),
    ],
  });
  await page.goto("/feed");

  await expect(page.getByText(/watched 3 episodes of/)).toBeVisible();
  await expect(page.getByText("(up to S1E5)")).toBeVisible();
  await expect(page.getByText("9/10")).toBeVisible();
});

test("you can comment on an activity", async ({ page }) => {
  await loginAsFakeUser(page);
  await mockSocial(page, {
    profiles: [me, alice],
    friendships: [friendship],
    activity: [activityRow({ id: 1 })],
  });
  await page.goto("/feed");

  await page.getByRole("button", { name: "Comments (0)" }).click();
  await page.getByPlaceholder("Write a comment…").fill("Great pick!");
  await page.getByRole("button", { name: "Post" }).click();

  await expect(page.getByText("Great pick!")).toBeVisible();
  await expect(page.getByRole("button", { name: "Comments (1)" })).toBeVisible();
});

test("friends page shows the invite link and the friend list", async ({ page }) => {
  await loginAsFakeUser(page);
  await mockSocial(page, {
    profiles: [me, alice],
    friendships: [friendship],
    inviteCode: "abc123",
  });
  await page.goto("/friends");

  await expect(page.getByText("tester", { exact: true })).toBeVisible();
  await expect(page.locator("input[readonly]")).toHaveValue(/\/invite\/abc123$/);
  await expect(page.getByRole("link", { name: "alice" })).toBeVisible();
});

test("copy link works even when the clipboard API is refused", async ({ page }) => {
  await loginAsFakeUser(page);
  await mockSocial(page, { profiles: [me, alice], friendships: [friendship], inviteCode: "abc123" });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("denied")) } });
    let copied = false;
    document.execCommand = (cmd: string) => (cmd === "copy" ? (copied = true) : false);
    (window as unknown as { wasCopied: () => boolean }).wasCopied = () => copied;
  });
  await page.goto("/friends");
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "Copied!" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { wasCopied: () => boolean }).wasCopied())).toBe(true);
});

test("a user without a username is asked to choose one", async ({ page }) => {
  await loginAsFakeUser(page);
  await mockSocial(page, { profiles: [{ id: FAKE_USER_ID, username: null }], inviteCode: "abc123" });
  await page.goto("/friends");

  await page.getByPlaceholder("e.g. walid_92").fill("newname");
  await page.getByRole("button", { name: "Save username" }).click();
  await expect(page.getByText("newname", { exact: true })).toBeVisible();
});

test("opening an invite link and accepting makes you friends", async ({ page }) => {
  await loginAsFakeUser(page);
  const db = await mockSocial(page, {
    profiles: [me],
    inviteInfo: { username: "alice", already_friends: false },
  });
  await page.goto("/invite/abc123");

  await expect(page.getByRole("heading", { name: "alice invited you" })).toBeVisible();
  await page.getByRole("button", { name: "Add friend" }).click();
  await expect(page.getByRole("heading", { name: /You're now friends with alice/ })).toBeVisible();
  expect(db.calls).toContain("accept_invite:abc123");
});

test("an invalid invite link shows an explanation", async ({ page }) => {
  await loginAsFakeUser(page);
  await mockSocial(page, { profiles: [me], inviteInfo: null });
  await page.goto("/invite/nope");
  await expect(page.getByRole("heading", { name: "Invite not valid" })).toBeVisible();
});

test("an invite opened while signed out is remembered for after sign-in", async ({ page }) => {
  await page.goto("/invite/abc123");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem("pendingInvite"));
  expect(stored).toBe("abc123");
});

test("comparing with a friend shows both sides and shared titles", async ({ page }) => {
  await loginAsFakeUser(page, [
    libraryRow({ id: 1, status: "completed", rating: 8 }),
    libraryRow({ id: 2, user_id: FRIEND_ID, status: "watching", rating: 9 }),
    libraryRow({ id: 3, user_id: FRIEND_ID, kind: "anime", external_id: 10, title: "Friend Only Anime" }),
  ]);
  await mockSocial(page, {
    profiles: [me, alice],
    friendships: [friendship],
    stats: {
      [FAKE_USER_ID]: { minutes: 300, episodes: 10, titles: 3, completed: 1, avg_rating: 8 },
      [FRIEND_ID]: { minutes: 1500, episodes: 50, titles: 7, completed: 4, avg_rating: 8.5 },
    },
  });
  await page.goto(`/friends/${FRIEND_ID}`);

  await expect(page.getByRole("heading", { name: "You vs alice" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "5h 0m" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "1d 1h" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Shared titles" })).toBeVisible();
  await expect(page.getByText(/You: Completed, ★ 8/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Friend Only Anime/ })).toBeVisible();
});
