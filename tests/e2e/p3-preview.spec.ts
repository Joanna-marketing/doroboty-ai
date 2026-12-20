import { expect, test } from "@playwright/test";
import { SCENARIO_DB } from "../../src/features/prototype/browser-storage";

test("P3 opens on a reviewed work sample and isolates preview changes", async ({
  page,
}, testInfo) => {
  await page.goto("/#/podglad/p3");
  const sampleTab = page.getByRole("tab", { name: "Próbka pracy" });
  await expect(sampleTab).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("W konkretnym zamówieniu brakuje kabla.")).toBeVisible();
  await expect(page.getByText("Suma: 4/6")).toBeVisible();
  await expect(page.getByText("Zapisana", { exact: true })).toBeVisible();
  await expect(page.locator(".record-stage")).toHaveText("W przeglądzie");
  const notes = page.getByText("Uzasadnienia poszczególnych kryteriów", { exact: true });
  await notes.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox", { name: "Weryfikacja", exact: true })).toHaveValue(
    "Opinia zespołu nie pozwoli porównać błędów w obu wersjach.",
  );
  await page.keyboard.press("Enter");

  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await page.screenshot({ path: testInfo.outputPath("podglad-p3.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  const assessment = (await page
    .getByRole("region", { name: "Ocena próbki pracy" })
    .boundingBox())!;
  const evidence = (await page
    .getByRole("region", { name: "Próbka pracy", exact: true })
    .boundingBox())!;
  expect(assessment.y).toBeGreaterThan(evidence.y + evidence.height);
  expect(assessment.x + assessment.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath("podglad-p3-telefon.png"), fullPage: true });

  await page.getByRole("button", { name: "Zaproszenie na rozmowę", exact: true }).click();
  await expect(page.locator(".record-stage")).toHaveText("Zaproszenie na rozmowę");
  expect(
    await page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name)),
  ).not.toContain(SCENARIO_DB);
  await page.reload();
  await expect(sampleTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".record-stage")).toHaveText("W przeglądzie");
});

test("BrightLabs accepts an application without a work sample", async ({ page }) => {
  await page.goto("/#/auth/sign-in");
  await page.getByRole("button", { name: "Wejdź jako Anna Kowalska", exact: true }).click();
  await expect(page).not.toHaveURL(/#\/auth\/sign-in/);
  await page.goto("/#/aplikuj/ai-operations-specialist");
  await expect(page.getByText("Opcjonalne zadanie", { exact: false })).toBeVisible();
  await page
    .getByLabel("Dlaczego pasujesz do tej roli?")
    .fill("Projektuję przepływy automatyzacji i sprawdzam obie klasy błędów.");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Wyślij aplikację", exact: true }).click();
  await page.getByRole("link", { name: "AI Operations Specialist", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Odpowiedź", exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Próbka pracy" })).toHaveCount(0);

  const savedApplication = page.url();
  await page.goto("/#/podglad/p3");
  await expect(page.getByText("Suma: 4/6")).toBeVisible();
  await page.getByRole("button", { name: "Zaproszenie na rozmowę", exact: true }).click();
  await expect(page.locator(".record-stage")).toHaveText("Zaproszenie na rozmowę");
  await page.goto(savedApplication);
  await expect(page.locator(".record-stage")).toHaveText("Aplikacja wysłana");
  await expect(page.getByRole("tab", { name: "Próbka pracy" })).toHaveCount(0);
});
