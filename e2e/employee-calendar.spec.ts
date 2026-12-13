import { expect, test, type Page } from "@playwright/test";
import { addDays, format } from "date-fns";
import { sv } from "date-fns/locale";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

const employeeId = "employee-calendar-1";
const serviceId = "service-calendar-1";
// Läses en gång när modulen laddas, och både rubrikförväntningarna och
// fixturernas bokningsdatum byggs ur den. Appen i webbläsaren läser sin egen
// klocka när sidan renderas, så utan att den pinnas glider de två ifrån
// varandra så snart körningen passerar midnatt: modulen laddad den 17:e,
// assertionen utförd den 18:e, och rubriken heter då en annan dag.
// installEmployeeApiFixtures pinnar därför webbläsarens klocka till exakt
// den här tidpunkten.
const today = new Date();
const secondaryDate = addDays(today, today.getDay() === 0 ? -1 : 1);
const dateKey = (date: Date) => format(date, "yyyy-MM-dd");
const todayHeading = format(today, "EEEE d MMMM", { locale: sv });
const secondaryShort = format(secondaryDate, "EEE d", { locale: sv });
const secondaryHeading = format(secondaryDate, "EEEE d MMMM yyyy", { locale: sv });
const accessToken = [
  btoa(JSON.stringify({ alg: "none", typ: "JWT" })),
  btoa(JSON.stringify({
    sub: employeeId,
    email: "employee@example.test",
    role: "Employee",
    exp: 4_102_444_800,
  })),
  "employee-calendar-smoke",
].join(".");

async function installEmployeeApiFixtures(page: Page) {
  // Samma tidpunkt som rubrikerna och fixturdatumen ovan bildades ur. Bara
  // Date pinnas — setTimeout och setInterval går som vanligt, så klick och
  // väntan i testet fungerar oförändrat.
  await page.clock.setFixedTime(today);

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (!path.startsWith("/api/")) return route.continue();

    if (path === "/api/public/tenants/elsa-beauty/organizations/elsa-beauty/profile") {
      return route.fulfill({ json: {
        name: "Elsa Beauty", slug: "elsa-beauty", logoUrl: null,
        primaryColor: "#8E3F58", accentColor: "#C25E76",
        contactEmail: null, contactPhone: null, locations: [],
      }});
    }
    if (path === "/api/auth/refresh" && request.method() === "POST") {
      return route.fulfill({ json: { accessToken } });
    }
    if (path === "/api/me" && request.method() === "GET") {
      return route.fulfill({
        json: {
          userId: employeeId,
          email: "employee@example.test",
          role: "Employee",
          firstName: "Elsa",
          lastName: "Medarbetare",
        },
      });
    }
    if (path === "/api/me/business-context" && request.method() === "GET") {
      return route.fulfill({
        json: {
          tenant: { id: "tenant-1", name: "Elsa Beauty", slug: "elsa-beauty" },
          organization: { id: "organization-1", name: "Elsa Beauty", slug: "elsa-beauty" },
          location: { id: "location-1", name: "Huvudsalong", slug: "default", timeZoneId: "Europe/Stockholm" },
          memberships: { tenantRole: null, organizationRole: null, locationRole: "Employee" },
        },
      });
    }
    if (path === "/api/me/business-context/locations" && request.method() === "GET") {
      return route.fulfill({ json: [] });
    }
    if (path === "/api/services" && request.method() === "GET") {
      return route.fulfill({
        json: [{
          id: serviceId,
          name: "Ansiktsbehandling",
          description: "Testbehandling",
          duration: "01:00:00",
          price: 1200,
          imageUrl: "/vite.svg",
        }],
      });
    }
    if (path === "/api/bookings/assigned" && request.method() === "GET") {
      return route.fulfill({
        json: [
          {
            id: "booking-today",
            userId: "customer-1",
            serviceId,
            employeeId,
            customerName: "Anna Andersson",
            startTime: `${dateKey(today)}T10:00:00`,
            endTime: `${dateKey(today)}T11:00:00`,
            status: "Active",
          },
          {
            id: "booking-thursday",
            userId: "customer-2",
            serviceId,
            employeeId,
            customerName: "Bea Berg",
            startTime: `${dateKey(secondaryDate)}T14:00:00`,
            endTime: `${dateKey(secondaryDate)}T14:30:00`,
            status: "Active",
          },
        ],
      });
    }

    return route.fulfill({ json: [] });
  });
}

test.beforeEach(async ({ context }) => {
  await context.addCookies([{
    name: "refreshToken",
    value: "employee-browser-session",
    domain: "127.0.0.1",
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
  }]);
});

test("employee overview and mobile selected-day calendar prioritize operational work", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await installEmployeeApiFixtures(page);

  await page.goto("/employee");
  await expect(page.getByRole("heading", { name: "Nästa kund" })).toBeVisible();
  await expect(page.getByText("Anna Andersson").first()).toBeVisible();
  // Dagens besök ersatte "Dagens agenda": hela salongens dag med incheckning,
  // flyttad hit från den borttagna receptionssidan.
  await expect(page.getByRole("heading", { name: "Dagens besök" })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await page.goto("/employee/bookings");
  await expect(page.getByRole("heading", { name: "Arbetskalender" })).toBeVisible();
  await expect(page.getByRole("heading", { name: todayHeading })).toBeVisible();
  await page.getByRole("button", { name: secondaryShort }).click();
  await expect(page.getByText("Bea Berg").last()).toBeVisible();
  await page.getByRole("button", { name: "Visa detaljer" }).click();
  await expect(page.getByRole("heading", { name: "Detaljer" })).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});

test("desktop employee calendar uses a time grid and month drills into a day", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await installEmployeeApiFixtures(page);

  await page.goto("/employee/bookings");
  const visit = page.getByRole("button", {
    name: /10:00 Ansiktsbehandling, Anna Andersson/i,
  });
  await expect(visit).toBeVisible();
  const box = await visit.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(60);
  expect(box?.width).toBeGreaterThan(120);

  await page.getByRole("button", { name: "Månad" }).click();
  await expect(page.getByText(format(today, "MMMM yyyy", { locale: sv }))).toBeVisible();
  await page.getByRole("button", {
    name: `${format(secondaryDate, "d MMMM", { locale: sv })}, 1 besök`,
  }).click();
  await expect(page.getByRole("button", { name: "Dag", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(secondaryHeading)).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
});
