import { expect, test, type Page, type Request } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

const userId = "customer-1";
const serviceId = "service-1";
const employeeId = "employee-1";

const accessToken = [
  btoa(JSON.stringify({ alg: "none", typ: "JWT" })),
  btoa(
    JSON.stringify({
      sub: userId,
      email: "ada@example.test",
      role: "Customer",
      exp: 4_102_444_800,
    })
  ),
  "browser-smoke",
].join(".");

type ApiFixtureOptions = {
  onRefresh?: (request: Request) => void;
  onCreateBooking?: (body: unknown) => void;
};

async function installApiFixtures(page: Page, options: ApiFixtureOptions = {}) {
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    // The glob also sees source-module paths such as /src/services/api/*.tsx.
    // Only the same-origin runtime API namespace belongs to this fixture.
    if (!path.startsWith("/api/")) {
      return route.continue();
    }

    if (path === "/api/public/tenants/elsa-beauty/organizations/elsa-beauty/profile") {
      return route.fulfill({ json: {
        name: "Elsa Beauty", slug: "elsa-beauty", logoUrl: null,
        primaryColor: "#8E3F58", accentColor: "#C25E76",
        contactEmail: null, contactPhone: null, locations: [],
      }});
    }
    if (path === "/api/auth/refresh" && method === "POST") {
      options.onRefresh?.(request);
      return route.fulfill({ json: { accessToken } });
    }
    if (path === "/api/me" && method === "GET") {
      return route.fulfill({
        json: {
          userId,
          email: "ada@example.test",
          role: "Customer",
          firstName: "Ada",
          lastName: "Lovelace",
        },
      });
    }
    if (path === "/api/me/business-context" && method === "GET") {
      return route.fulfill({
        json: {
          tenant: { id: "tenant-1", name: "Elsa Beauty", slug: "elsa-beauty" },
          organization: { id: "organization-1", name: "Elsa Beauty", slug: "elsa-beauty" },
          location: {
            id: "location-1",
            name: "Stockholm",
            slug: "stockholm",
            timeZoneId: "Europe/Stockholm",
          },
          memberships: {
            tenantRole: null,
            organizationRole: null,
            locationRole: null,
          },
        },
      });
    }
    if (path === "/api/services" && method === "GET") {
      return route.fulfill({
        json: [
          {
            id: serviceId,
            name: "Klassisk ansiktsbehandling",
            description: "En lugn pilotbehandling",
            duration: "01:00:00",
            price: 895,
            imageUrl: "/vite.svg",
          },
        ],
      });
    }
    if (path === "/api/users/employees" && method === "GET") {
      return route.fulfill({
        json: [
          {
            id: employeeId,
            firstName: "Elsa",
            lastName: "Andersson",
            email: "elsa@example.test",
          },
        ],
      });
    }
    if (path === "/api/bookings/availability" && method === "GET") {
      const date = url.searchParams.get("date");
      return route.fulfill({
        json: [
          {
            date,
            availableSlots: [
              {
                startTime: `${date}T10:00:00`,
                endTime: `${date}T11:00:00`,
                isAvailable: true,
              },
            ],
          },
        ],
      });
    }
    if (path === "/api/bookings" && method === "POST") {
      options.onCreateBooking?.(request.postDataJSON());
      return route.fulfill({
        json: {
          id: "booking-1",
          userId,
          serviceId,
          employeeId,
          startTime: "2026-07-21T10:00:00",
          endTime: "2026-07-21T11:00:00",
          status: "Confirmed",
        },
      });
    }

    return route.fulfill({ json: [] });
  });
}

test.beforeEach(async ({ context }) => {
  await context.addCookies([
    {
      name: "refreshToken",
      value: "browser-session-fixture",
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
});

test("restores the cookie-backed session and enters the protected dashboard", async ({ page }) => {
  let refreshCookie = "";
  await installApiFixtures(page, {
    onRefresh: (request) => {
      refreshCookie = request.headers().cookie ?? "";
    },
  });

  await page.goto("/dashboard");

  await expect(page.getByRole("heading", { name: "Välkommen, Ada!" })).toBeVisible();
  await expect(page.getByLabel("Aktiv organisation Elsa Beauty, plats Stockholm")).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
  expect(refreshCookie).toContain("refreshToken=browser-session-fixture");
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("completes the authenticated no-Stripe booking journey on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  let createBody: Record<string, unknown> | undefined;
  await installApiFixtures(page, {
    onCreateBooking: (body) => {
      createBody = body as Record<string, unknown>;
    },
  });

  await page.goto("/bookings");
  await page.locator("label").filter({ hasText: "Klassisk ansiktsbehandling" }).click();
  await expect(page.getByRole("radio", { name: /Klassisk ansiktsbehandling/ })).toBeChecked();
  await page.getByRole("button", { name: "Nästa" }).click();
  await page.locator("label").filter({ hasText: "Elsa Andersson" }).click();
  await expect(page.getByRole("radio", { name: /Elsa Andersson/ })).toBeChecked();
  await page.getByRole("button", { name: "Nästa" }).click();

  const availableDay = page.getByRole("gridcell", {
    name: String(new Date().getDate()),
    exact: true,
  });
  await availableDay.click();
  await page.getByRole("button", { name: "Nästa" }).click();
  await page.getByRole("button", { name: "10:00 - 11:00" }).click();
  await page.getByRole("button", { name: "Bekräfta bokning" }).click();

  const review = page.getByRole("dialog", { name: "Bekräfta din bokning" });
  await expect(review).toContainText("Klassisk ansiktsbehandling");
  await expect(review).toContainText("Elsa Andersson");
  await expectNoSeriousAccessibilityViolations(page);
  await review.getByRole("button", { name: "Bekräfta", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Tack för din bokning!" })).toBeVisible();
  await expect(page).toHaveURL(/\/booking-confirmation\/booking-1$/);
  expect(createBody).toMatchObject({
    userId,
    serviceId,
    employeeId,
    startTime: expect.stringMatching(/T10:00:00$/),
    endTime: expect.stringMatching(/T11:00:00$/),
  });
  expect(createBody).not.toHaveProperty("paymentMethodId");
  expect(createBody).not.toHaveProperty("paymentIntentId");
});
