import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

test("public home and login have no serious WCAG A/AA violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Logga in" })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});

test("dark public home and login have no serious WCAG A/AA violations", async ({ page }) => {
  await page.goto("/");
  await page.locator('label:has(input[aria-label="Byt till mörkt tema"])').click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expectNoSeriousAccessibilityViolations(page);

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Logga in" })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});
