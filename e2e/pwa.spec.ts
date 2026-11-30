import { expect, test } from "@playwright/test";
import { loginAsFakeUser, mockPublicApis } from "./fixtures";

test("the app is installable: manifest, icons and theme are declared", async ({ page, request }) => {
  await mockPublicApis(page);
  await page.goto("/");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(1);

  const res = await request.get("/manifest.webmanifest");
  expect(res.ok()).toBeTruthy();
  const manifest = await res.json();
  expect(manifest.display).toBe("standalone");
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(sizes).toContain("192x192");
  expect(sizes).toContain("512x512");
  for (const icon of manifest.icons) {
    expect((await request.get(icon.src)).ok()).toBeTruthy();
  }
});

test("the service worker file is served", async ({ request }) => {
  const res = await request.get("/sw.js");
  expect(res.ok()).toBeTruthy();
  expect(await res.text()).toContain("addEventListener");
});

test("signed-in navigation is reachable and Sign out is available", async ({ page }) => {
  await mockPublicApis(page);
  await loginAsFakeUser(page);
  await page.goto("/library");
  const nav = page.getByRole("navigation", { name: "Main" });
  for (const name of ["My list", "Calendar", "Activity", "Friends", "Stats"]) {
    await expect(nav.getByRole("link", { name })).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
});

test("on a phone the tabs sit at the bottom of the screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await mockPublicApis(page);
  await loginAsFakeUser(page);
  await page.goto("/library");
  const box = await page.getByRole("navigation", { name: "Main" }).boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y + box!.height).toBeGreaterThan(780);
  // pas de défilement horizontal
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
