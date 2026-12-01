import { expect, test } from "@playwright/test";
import { libraryRow, loginAsFakeUser, mockDiscussion, mockPublicApis } from "./fixtures";

// Faux micro : option de lancement propre à Chromium, donc placée en haut du fichier
test.use({
  permissions: ["microphone"],
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
});

test("you can record and send a voice message", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "fake microphone is a Chromium flag");
  await mockPublicApis(page);
  await loginAsFakeUser(page, [libraryRow({ id: 1, status: "watching" })]);
  const db = await mockDiscussion(page);
  await page.goto("/tv/1");

  await page.getByRole("button", { name: "Record a voice message" }).click();
  await expect(page.getByText(/Recording 0:0/)).toBeVisible();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByLabel("Voice message preview")).toBeVisible();

  await page.getByRole("button", { name: "Post" }).click();
  // Le faux fichier du test (1 octet) n'est pas lisible : Chromium masque alors le lecteur, on vérifie sa présence et son lien
  const player = page.getByLabel("Voice message", { exact: true });
  await expect(player).toBeAttached();
  await expect(player).toHaveAttribute("src", /comment-media\/.+\.webm/);
  // Régression : le lecteur ne doit pas être écrasé (largeur en % dans une bulle ajustée au contenu)
  const box = await player.boundingBox();
  expect(box!.width).toBeGreaterThan(200);
  expect(db.uploads.some((u) => u.path.endsWith(".webm"))).toBe(true);
});
