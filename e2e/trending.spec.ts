import { expect, test } from "@playwright/test";
import { mockPublicApis } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await mockPublicApis(page);
});

test("trending lists ranked series with their rating", async ({ page }) => {
  await page.goto("/trending");
  await expect(page.getByRole("heading", { name: "Top rated" })).toBeVisible();
  await expect(page.getByText("#1 · ★ 9.1")).toBeVisible();
  await expect(page.getByText("#2 · ★ 8.4")).toBeVisible();
});

test("period and genre filters change the request", async ({ page }) => {
  const urls: string[] = [];
  page.on("request", (r) => r.url().includes("/rest/v1/top_shows") && r.method() === "GET" && urls.push(r.url()));
  await page.goto("/trending");
  await expect(page.getByText("#1 · ★ 9.1")).toBeVisible();

  await page.getByRole("button", { name: "All time" }).click();
  await expect.poll(() => urls.some((u) => u.includes("weight=gte.70"))).toBe(true);

  await page.getByRole("button", { name: "Horror" }).click();
  await expect.poll(() => urls.some((u) => decodeURIComponent(u).includes('genres=cs.{Horror}'))).toBe(true);
  await expect(page.getByRole("button", { name: "Horror" })).toHaveAttribute("aria-pressed", "true");
});

test("anime tab loads anime and uses anime genres", async ({ page }) => {
  await page.goto("/trending");
  await page.getByRole("button", { name: "Anime" }).click();
  await expect(page.getByRole("button", { name: "Psychological" })).toBeVisible();
  await expect(page.getByRole("button", { name: "War" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Test Anime/ })).toBeVisible();
});

test("trending is reachable from the navigation without signing in", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Trending" }).click();
  await expect(page).toHaveURL(/\/trending$/);
});
