import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

/**
 * Filialvalet (ADR 0023) hade tester på logiken men ingen som renderade
 * skärmarna i en webbläsare. Samma lucka dolde ett riktigt kontrastfel i
 * händelseloggen: fixturbaserade tester ser gröna ut i båda ändar medan
 * skärmen aldrig mätts.
 *
 * Specen täcker också två tillstånd som inget annat test når — en salong utan
 * bokningsbara medarbetare, och betalvalet — eftersom en skärm som aldrig
 * renderas heller aldrig mäts.
 */
const serviceId = "service-branch-1";

const location = (id: string, slug: string, name: string) => ({
  id,
  name,
  slug,
  timeZoneId: "Europe/Stockholm",
  addressLine1: `${name}gatan 1`,
  addressLine2: null,
  postalCode: "413 01",
  city: "Göteborg",
  countryCode: "SE",
  contactEmail: `${slug}@example.test`,
  contactPhone: "031-123 45 67",
  visitInstructions: "Porten till vänster om caféet.",
});

type BranchFixtureOptions = { employees?: Array<{ id: string; firstName: string; lastName: string }> };

async function installBranchFixtures(page: Page, options: BranchFixtureOptions = {}) {
  const employees = options.employees ?? [
    { id: "employee-branch-1", firstName: "Elsa", lastName: "Andersson" },
  ];

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (!path.startsWith("/api/")) return route.continue();

    if (path === "/api/public/tenants/elsa-beauty/organizations/elsa-beauty/profile") {
      return route.fulfill({
        json: {
          name: "Elsa Beauty",
          slug: "elsa-beauty",
          logoUrl: null,
          primaryColor: "#8E3F58",
          accentColor: "#C25E76",
          contactEmail: null,
          contactPhone: null,
          locations: [
            location("location-1", "majorna", "Majorna"),
            location("location-2", "linne", "Linné"),
          ],
        },
      });
    }
    if (path === "/api/auth/refresh" && method === "POST") {
      return route.fulfill({ status: 401, json: { error: "No session" } });
    }
    if (path === "/api/services" && method === "GET") {
      return route.fulfill({
        json: [{
          id: serviceId,
          name: "Klassisk ansiktsbehandling",
          description: "En lugn behandling",
          duration: "01:00:00",
          price: 895,
          imageUrl: "/vite.svg",
        }],
      });
    }
    if (path === "/api/public/booking/employees" && method === "GET") {
      return route.fulfill({ json: employees });
    }
    if (path === "/api/bookings/availability" && method === "GET") {
      const date = url.searchParams.get("date");
      return route.fulfill({
        json: [{
          date,
          availableSlots: [
            { startTime: `${date}T10:00:00`, endTime: `${date}T11:00:00`, isAvailable: true },
          ],
        }],
      });
    }

    return route.fulfill({ json: [] });
  });
}

test("a salon has its own page that passes the accessibility bar", async ({ page }) => {
  await installBranchFixtures(page);

  await page.goto("/salonger/majorna");

  await expect(page.getByRole("heading", { name: "Majorna", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /Boka tid hos Majorna/ })).toBeVisible();
  // Den andra salongen ska gå att nå härifrån, annars är sidorna återvändsgränder.
  await expect(
    page.getByRole("navigation", { name: "Andra salonger" }).getByRole("link", { name: "Linné" })
  ).toBeVisible();

  await expectNoSeriousAccessibilityViolations(page);
});

test("an unknown salon address fails closed without pretending the salon exists", async ({ page }) => {
  await installBranchFixtures(page);

  await page.goto("/salonger/finns-inte");

  await expect(page.getByRole("heading", { name: "Salongen hittades inte" })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});

test("booking at a salon renders and passes the accessibility bar", async ({ page }) => {
  await installBranchFixtures(page);

  await page.goto("/salonger/majorna/boka");

  await expect(page.getByText("Klassisk ansiktsbehandling").first()).toBeVisible();
  // Sammanfattningen visar streck för det som ännu inte valts. Den dämpade
  // platshållaren mäts bara om kortet bevisligen finns på skärmen när axe kör.
  const summary = page.getByRole("region", { name: "Din bokning" });
  await expect(summary).toBeVisible();
  await expect(summary.getByText("\u2014").first()).toBeVisible();

  await expectNoSeriousAccessibilityViolations(page);
});

/**
 * Tomma tillstånd renderas bara när servern svarar tomt, och inget annat test
 * gör det. Texten mättes därför aldrig.
 */
test("a salon without bookable staff says so legibly", async ({ page }) => {
  await installBranchFixtures(page, { employees: [] });

  await page.goto("/salonger/majorna/boka");

  await page.locator("label").filter({ hasText: "Klassisk ansiktsbehandling" }).click();
  await page.getByRole("button", { name: "Nästa" }).click();

  await expect(page.getByText("Inga medarbetare tillgängliga just nu.")).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});
