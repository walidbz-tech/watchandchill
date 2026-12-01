import { expect, test } from "@playwright/test";
import { mockPublicApis } from "./fixtures";

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };

test("opening the app checks freshness once and keeps refreshing until fresh", async ({ page }) => {
  await mockPublicApis(page);
  let calls = 0;
  await page.route(/supabase\.co\/functions\/v1\/trending-refresh/, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    calls += 1;
    const status = calls < 3 ? "running" : "fresh";
    return route.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify({ status }) });
  });
  await page.goto("/");
  await expect.poll(() => calls).toBe(3);
  // navigation interne : pas de nouvelle vérification
  await page.getByRole("link", { name: "Trending" }).click();
  await page.waitForTimeout(300);
  expect(calls).toBe(3);
});
