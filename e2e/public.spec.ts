import { expect, test } from "@playwright/test";
import { mockMagicLink, mockPublicApis } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await mockPublicApis(page);
});

test("home shows today's shows and trending anime", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Shows airing today" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Trending anime" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Test Show/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Test Anime/ })).toBeVisible();
});

test("search shows results for shows and anime", async ({ page }) => {
  await page.goto("/");
  await page.getByPlaceholder("Search a show or an anime…").fill("test");
  await expect(page.getByRole("heading", { name: "Shows", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Anime", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Test Show/ })).toBeVisible();
});

test("show page displays details and read-only episodes when signed out", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Test Show/ }).click();
  await expect(page).toHaveURL(/\/tv\/1$/);
  await expect(page.getByRole("heading", { name: /Test Show/ })).toBeVisible();
  await expect(page.getByText("A test show.")).toBeVisible(); // le HTML du synopsis est nettoyé
  await expect(page.getByRole("link", { name: "Sign in" }).last()).toBeVisible();
  await expect(page.getByRole("checkbox").first()).toBeDisabled();
});

test("anime page lists the episodes already aired", async ({ page }) => {
  await page.goto("/anime/10");
  await expect(page.getByRole("heading", { name: /Test Anime/ })).toBeVisible();
  // épisode 3 pas encore diffusé : seuls 1 et 2 sont cochables
  await expect(page.getByRole("checkbox")).toHaveCount(2);
});

test("magic link form confirms the email was sent", async ({ page }) => {
  await mockMagicLink(page);
  await page.goto("/login");
  await page.getByPlaceholder("you@example.com").fill("someone@example.com");
  await page.getByRole("button", { name: "Send magic link" }).click();
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
});

test("protected pages redirect to the sign-in form", async ({ page }) => {
  for (const path of ["/library", "/calendar", "/stats"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  }
});

test("show page lets you add the next episode to Google or Apple Calendar", async ({ page }) => {
  await page.goto("/tv/1");
  await expect(page.getByRole("heading", { name: "Add to your calendar" })).toBeVisible();

  const google = page.getByRole("link", { name: "Add S1E3 to Google Calendar" });
  const href = (await google.getAttribute("href")) ?? "";
  expect(href).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?/);
  const params = new URL(href).searchParams;
  expect(params.get("action")).toBe("TEMPLATE");
  expect(params.get("text")).toBe("Test Show S1E3");
  expect(params.get("dates")).toMatch(/^\d{8}T\d{6}Z\/\d{8}T\d{6}Z$/);

  // Apple : un vrai lien https vers /ics (pas un téléchargement de fichier local)
  const apple = page.getByRole("link", { name: "Add S1E3 to Apple Calendar" });
  const appleHref = (await apple.getAttribute("href")) ?? "";
  expect(appleHref).toMatch(/^\/ics\?e=[\w-]+$/);

  const { onRequestGet } = await import("../functions/ics");
  const res = onRequestGet({ request: new Request(new URL(appleHref, "https://example.test")) });
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toContain("text/calendar");
  expect(res.headers.get("content-disposition")).toContain("inline");
  const text = await res.text();
  expect(text).toContain("BEGIN:VCALENDAR");
  expect(text).toContain("SUMMARY:Test Show S1E3");
  expect(text).toContain("DTSTART:");
  expect(text).toContain("END:VCALENDAR");
  // Sans heure de diffusion : soirée 21h-22h (heure locale)
  const payload = Buffer.from(JSON.stringify([{ t: "Show S1E4", d: "", u: "https://example.test", i: "u", day: "2026-12-05" }])).toString("base64url");
  const evening = await onRequestGet({ request: new Request(`https://example.test/ics?e=${payload}`) }).text();
  expect(evening).toContain("DTSTART:20261205T210000\r\n");
  expect(evening).toContain("DTEND:20261205T220000\r\n");
  expect(onRequestGet({ request: new Request("https://example.test/ics?e=nope") }).status).toBe(400);
});

test("anime page offers the same calendar buttons", async ({ page }) => {
  await page.goto("/anime/10");
  await expect(page.getByRole("link", { name: "Add Ep 3 to Google Calendar" })).toBeVisible();
});
