import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

const serviceId = "service-1";
const employeeId = "employee-1";
const managementToken = "guest-management-token";

type GuestFixtureOptions = {
  onStartSession?: (body: unknown) => void;
  onVerify?: (body: unknown) => void;
  onBook?: () => void;
  onManagementRequest?: (method: string, authorization: string) => void;
  onReschedule?: (body: unknown) => void;
  bookingStatus?: () => { status: string; canCancel: boolean; startTime?: string };
};

/**
 * ADR 0022: gästen är helt anonym. Fixturen sätter aldrig någon session och
 * svarar aldrig med kod eller hanteringstoken — precis som servern.
 */
async function installGuestApiFixtures(page: Page, options: GuestFixtureOptions = {}) {
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const method = request.method();

    if (!path.startsWith("/api/")) {
      return route.continue();
    }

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
          locations: [],
        },
      });
    }
    if (path === "/api/auth/refresh" && method === "POST") {
      return route.fulfill({ status: 401, json: { error: "No session" } });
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
    // Gästsidan använder den publika listan; den skyddade finns kvar för inloggade.
    if (path === "/api/public/booking/employees" && method === "GET") {
      return route.fulfill({
        json: [{ id: employeeId, firstName: "Elsa", lastName: "Andersson" }],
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
              { startTime: `${date}T10:00:00`, endTime: `${date}T11:00:00`, isAvailable: true },
            ],
          },
        ],
      });
    }
    if (path === "/api/public/booking-sessions" && method === "POST") {
      options.onStartSession?.(request.postDataJSON());
      return route.fulfill({
        json: {
          sessionId: "session-1",
          maskedEmail: "g***@example.test",
          codeExpiresAtUtc: "2030-01-01T10:10:00Z",
          sessionExpiresAtUtc: "2030-01-01T10:20:00Z",
          attemptsRemaining: 5,
        },
      });
    }
    if (path === "/api/public/booking-sessions/session-1/verify" && method === "POST") {
      options.onVerify?.(request.postDataJSON());
      return route.fulfill({
        json: { sessionId: "session-1", sessionExpiresAtUtc: "2030-01-01T10:20:00Z" },
      });
    }
    if (path === "/api/public/booking-sessions/session-1/book" && method === "POST") {
      options.onBook?.();
      return route.fulfill({
        json: {
          booking: {
            serviceName: "Klassisk ansiktsbehandling",
            employeeName: "Elsa Andersson",
            startTime: "2030-01-10T10:00:00",
            endTime: "2030-01-10T11:00:00",
            price: 895,
            status: "Active",
            canCancel: true,
          },
          managementLinkSent: true,
        },
      });
    }
    if (path === "/api/public/bookings/manage/availability") {
      options.onManagementRequest?.(method, request.headers().authorization ?? "");
      return route.fulfill({
        json: [
          {
            date: "2030-01-11",
            availableSlots: [
              {
                startTime: "2030-01-11T14:00:00",
                endTime: "2030-01-11T15:00:00",
                isAvailable: true,
              },
            ],
          },
        ],
      });
    }
    if (path === "/api/public/bookings/manage/calendar") {
      options.onManagementRequest?.(method, request.headers().authorization ?? "");
      return route.fulfill({
        contentType: "text/calendar",
        body: "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n",
      });
    }
    if (path === "/api/public/bookings/manage") {
      options.onManagementRequest?.(method, request.headers().authorization ?? "");
      if (method === "DELETE") {
        return route.fulfill({ json: { message: "Bokningen är avbokad." } });
      }
      if (method === "PUT") {
        options.onReschedule?.(request.postDataJSON());
        return route.fulfill({
          json: {
            serviceName: "Klassisk ansiktsbehandling",
            employeeName: "Elsa Andersson",
            startTime: "2030-01-11T14:00:00",
            endTime: "2030-01-11T15:00:00",
            price: 895,
            status: "Active",
            canCancel: true,
          },
        });
      }
      const state = options.bookingStatus?.() ?? { status: "Active", canCancel: true };
      return route.fulfill({
        json: {
          serviceName: "Klassisk ansiktsbehandling",
          employeeName: "Elsa Andersson",
          startTime: "2030-01-10T10:00:00",
          endTime: "2030-01-10T11:00:00",
          price: 895,
          ...state,
        },
      });
    }

    return route.fulfill({ json: [] });
  });
}

async function selectTimeAsGuest(page: Page) {
  await page.goto("/bookings");
  await page.locator("label").filter({ hasText: "Klassisk ansiktsbehandling" }).click();
  await page.getByRole("button", { name: "Nästa" }).click();
  await page.locator("label").filter({ hasText: "Elsa Andersson" }).click();
  await page.getByRole("button", { name: "Nästa" }).click();
  await page
    .getByRole("gridcell", { name: String(new Date().getDate()), exact: true })
    .click();
  await page.getByRole("button", { name: "Nästa" }).click();
  await page.getByRole("button", { name: "10:00 - 11:00" }).click();
  await page.getByRole("button", { name: "Bekräfta bokning" }).click();
}

test("guest books without an account on a 320 px screen", async ({ page }) => {
  // Sex steg plus två fullständiga axe-genomsökningar ryms inte i standardtiden.
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 720 });
  let startBody: Record<string, unknown> | undefined;
  let verifyBody: Record<string, unknown> | undefined;
  let booked = false;
  await installGuestApiFixtures(page, {
    onStartSession: (body) => {
      startBody = body as Record<string, unknown>;
    },
    onVerify: (body) => {
      verifyBody = body as Record<string, unknown>;
    },
    onBook: () => {
      booked = true;
    },
  });

  await selectTimeAsGuest(page);

  // Ingen inloggning krävs; kontaktsteget kommer direkt.
  await expect(page).toHaveURL(/\/bookings$/);
  await expect(page.getByRole("heading", { name: "Dina uppgifter" })).toBeVisible();

  await page.getByRole("textbox", { name: "Förnamn", exact: true }).fill("Gustav");
  await page.getByRole("textbox", { name: "Efternamn", exact: true }).fill("Gäst");
  await page.getByRole("textbox", { name: "E-post", exact: true }).fill("gustav@example.test");
  await page.getByRole("textbox", { name: "Mobilnummer", exact: true }).fill("070-123 45 67");
  await page.getByRole("button", { name: "Skicka kod" }).click();

  await expect(page.getByRole("heading", { name: "Bekräfta din e-post" })).toBeVisible();
  await expect(page.getByText("g***@example.test")).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  await page.getByRole("textbox", { name: "Kod från mejlet", exact: true }).fill("123456");
  await page.getByRole("button", { name: "Bekräfta och boka" }).click();

  await expect(page.getByRole("heading", { name: "Din tid är bokad" })).toBeVisible();
  await expect(page.getByText(/mejlat en personlig länk/i)).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);

  expect(startBody).toMatchObject({ serviceId, employeeId });
  expect(startBody).not.toHaveProperty("tenantId");
  expect(startBody).not.toHaveProperty("organizationId");
  expect(startBody).not.toHaveProperty("locationId");
  expect(startBody).not.toHaveProperty("price");
  expect(verifyBody).toMatchObject({ code: "123456" });
  expect(booked).toBe(true);

  const bodyOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(bodyOverflow).toBeLessThanOrEqual(0);
});

test("management link opens one booking, hides its token and cancels on confirmation", async ({
  page,
}) => {
  let cancelled = false;
  const seenAuthorization: string[] = [];
  await installGuestApiFixtures(page, {
    onManagementRequest: (method, authorization) => {
      seenAuthorization.push(authorization);
      if (method === "DELETE") cancelled = true;
    },
    bookingStatus: () =>
      cancelled ? { status: "Cancelled", canCancel: false } : { status: "Active", canCancel: true },
  });

  await page.goto(`/boka/hantera?t=${managementToken}`);

  await expect(page.getByRole("heading", { name: "Din bokning" })).toBeVisible();
  await expect(page.getByText("Klassisk ansiktsbehandling")).toBeVisible();

  // Token lämnar adressfältet direkt efter laddning.
  await expect(page).toHaveURL(/\/boka\/hantera$/);
  expect(page.url()).not.toContain(managementToken);
  await expectNoSeriousAccessibilityViolations(page);

  await page.getByRole("button", { name: "Avboka tiden" }).click();
  await page.getByRole("button", { name: "Ja, avboka" }).click();

  await expect(page.getByText("Din tid är avbokad.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Avboka tiden" })).toHaveCount(0);
  expect(seenAuthorization.every((value) => value === `BookingToken ${managementToken}`)).toBe(
    true
  );
});

test("guest moves the booking to a new time through the link", async ({ page }) => {
  let rescheduleBody: Record<string, unknown> | undefined;
  const seenAuthorization: string[] = [];
  await installGuestApiFixtures(page, {
    onReschedule: (body) => {
      rescheduleBody = body as Record<string, unknown>;
    },
    onManagementRequest: (_method, authorization) => {
      seenAuthorization.push(authorization);
    },
  });

  await page.goto(`/boka/hantera?t=${managementToken}`);
  await page.getByRole("button", { name: "Boka om tiden" }).click();

  await expect(page.getByText(/nuvarande tid är kvar/i)).toBeVisible();
  await page.getByLabel("Datum", { exact: true }).fill("2030-01-11");
  await page.getByRole("button", { name: "14:00" }).click();

  await expect(page.getByText(/11 januari 2030/)).toBeVisible();
  expect(rescheduleBody).toMatchObject({ startTime: "2030-01-11T14:00:00" });

  // Varje anrop bär token i sitt eget schema, aldrig i adressen.
  expect(seenAuthorization.every((value) => value === `BookingToken ${managementToken}`)).toBe(
    true
  );
  expect(page.url()).not.toContain(managementToken);
  await expectNoSeriousAccessibilityViolations(page);
});

test("invalid management link fails closed without revealing anything", async ({ page }) => {
  await page.route("**/api/public/bookings/manage", (route) =>
    route.fulfill({
      status: 404,
      json: "Länken är inte längre giltig. Kontakta kliniken om du behöver hjälp.",
    })
  );

  await page.goto("/boka/hantera?t=not-a-real-token");

  const alert = page.getByRole("alert");
  await expect(alert).toContainText(/Länken är inte längre giltig/);
  await expectNoSeriousAccessibilityViolations(page);
});
