import { expect, test } from "@playwright/test";
import {
  apiBaseUrl,
  expectBackendReady,
  isApiPath,
  loginAs,
  logout,
} from "./realBackend";

const mutationsEnabled = process.env.E2E_ALLOW_BUSINESS_MUTATIONS === "true";
const disposableDatabaseName = process.env.E2E_DISPOSABLE_DATABASE_NAME ?? "";
const apiUrl = new URL(apiBaseUrl);
const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

const toLocalDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const futureWeekday = () => {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + 7);
  while (date.getDay() === 0 || date.getDay() === 6) {
    date.setDate(date.getDate() + 1);
  }
  return date;
};

test.describe("disposable real booking lifecycle", () => {
  test.setTimeout(120_000);

  test.skip(
    !mutationsEnabled,
    "Set E2E_ALLOW_BUSINESS_MUTATIONS=true only for an explicitly disposable local database",
  );

  test.beforeAll(() => {
    expect(loopbackHosts.has(apiUrl.hostname), "Mutation API must be loopback-only").toBe(true);
    expect(disposableDatabaseName).toMatch(/^ElsaBeautyBrowserMutation_[A-Za-z0-9_]+$/);
  });

  test("persists, reads and cancels a booking through the real pipeline", async ({
    page,
    request,
  }) => {
    await expectBackendReady(request);
    await page.setViewportSize({ width: 320, height: 720 });

    let activeBearer: string | undefined;
    page.on("request", (browserRequest) => {
      if (browserRequest.url().startsWith(apiBaseUrl)) {
        activeBearer = browserRequest.headers().authorization ?? activeBearer;
      }
    });

    await loginAs(page, "Employee");
    await expect.poll(() => activeBearer).toMatch(/^Bearer /);
    const employeeProfile = await request.get(`${apiBaseUrl}/me`, {
      headers: { Authorization: activeBearer! },
    });
    expect(employeeProfile.ok()).toBe(true);
    const employeeId = (await employeeProfile.json()).userId as string;

    const bookingDate = futureWeekday();
    const bookingDateString = toLocalDate(bookingDate);
    const workDay = await request.put(`${apiBaseUrl}/workdays/${employeeId}`, {
      headers: { Authorization: activeBearer! },
      data: {
        from: bookingDateString,
        to: bookingDateString,
        workDays: [
          {
            date: bookingDateString,
            startTime: "09:00:00",
            endTime: "17:00:00",
            breakStart: null,
            breakEnd: null,
          },
        ],
      },
    });
    expect(workDay.ok(), "Seeded Employee must be allowed to establish their own work day").toBe(true);
    await logout(page);

    activeBearer = undefined;
    await loginAs(page, "Customer");
    await expect.poll(() => activeBearer).toMatch(/^Bearer /);
    await page.goto("/bookings");

    await page.locator("label").filter({ hasText: "Läppfillers 1 ml" }).first().click();
    await expect(page.getByRole("radio", { name: /Läppfillers 1 ml/ })).toBeChecked();
    await page.getByRole("button", { name: "Nästa" }).click();
    await page.locator("label").filter({ hasText: "Emma Andersson" }).click();
    await expect(page.getByRole("radio", { name: /Emma Andersson/ })).toBeChecked();
    await page.getByRole("button", { name: "Nästa" }).click();

    await page.getByRole("gridcell", {
      name: String(bookingDate.getDate()),
      exact: true,
    }).click();
    await page.getByRole("button", { name: "Nästa" }).click();
    await page.getByRole("button", { name: "09:00 - 09:30" }).click();
    await page.getByRole("button", { name: "Bekräfta bokning" }).click();

    const review = page.getByRole("dialog", { name: "Bekräfta din bokning" });
    await expect(review).toContainText("Läppfillers 1 ml");
    await expect(review).toContainText("Emma Andersson");
    const createdResponse = page.waitForResponse(
      (response) =>
        isApiPath(response.url(), "/bookings") &&
        response.request().method() === "POST",
    );
    await review.getByRole("button", { name: "Bekräfta", exact: true }).click();
    const created = await createdResponse;
    expect(created.ok(), "Booking POST must persist successfully").toBe(true);
    const createdBooking = (await created.json()) as { id: string; status?: string };

    await expect(page.getByRole("heading", { name: "Tack för din bokning!" })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/booking-confirmation/${createdBooking.id}$`));

    const bookingsRead = page.waitForResponse(
      (response) => isApiPath(response.url(), "/bookings/me") && response.ok(),
    );
    await page.getByRole("link", { name: "Mina bokningar", exact: true }).click();
    const persistedBookings = (await (await bookingsRead).json()) as Array<{
      id: string;
      serviceId: string;
      status?: string;
    }>;
    expect(persistedBookings.some((booking) => booking.id === createdBooking.id)).toBe(true);
    await expect(page.getByRole("heading", { name: "Läppfillers 1 ml" })).toBeVisible();

    const persisted = await request.get(`${apiBaseUrl}/bookings/${createdBooking.id}`, {
      headers: { Authorization: activeBearer! },
    });
    expect(persisted.ok(), "Customer must be able to read back their persisted booking").toBe(true);

    await page.getByRole("button", { name: "Avboka", exact: true }).click();
    const cancellation = page.waitForResponse(
      (response) =>
        isApiPath(response.url(), `/bookings/${createdBooking.id}`) &&
        response.request().method() === "DELETE",
    );
    await page
      .getByRole("dialog", { name: "Avboka bokningen?" })
      .getByRole("button", { name: "Avboka bokningen" })
      .click();
    expect((await cancellation).ok(), "Cancellation DELETE must succeed").toBe(true);
    await expect(page.getByRole("heading", { name: "Läppfillers 1 ml" })).toHaveCount(0);

    const cancelled = await request.get(`${apiBaseUrl}/bookings/${createdBooking.id}`, {
      headers: { Authorization: activeBearer! },
    });
    expect(
      cancelled.status(),
      "Cancelled bookings are intentionally hidden from the customer detail contract",
    ).toBe(404);
    await logout(page);

    activeBearer = undefined;
    await loginAs(page, "Admin");
    await expect.poll(() => activeBearer).toMatch(/^Bearer /);
    const cancellationReport = await request.get(`${apiBaseUrl}/bookings/report`, {
      headers: { Authorization: activeBearer! },
      params: { from: bookingDateString, to: bookingDateString },
    });
    expect(cancellationReport.ok(), "Admin report must expose persisted cancellation state").toBe(true);
    const report = (await cancellationReport.json()) as {
      rows: Array<{
        startTime: string;
        serviceName: string;
        employeeName: string;
        isCancelled: boolean;
      }>;
    };
    expect(
      report.rows.some(
        (row) =>
          row.isCancelled &&
          row.serviceName === "Läppfillers 1 ml" &&
          row.employeeName === "Emma Andersson" &&
          row.startTime.startsWith(`${bookingDateString}T09:00:00`),
      ),
      "Tenant-scoped report must retain the cancelled booking as a soft-deleted record",
    ).toBe(true);
    await logout(page);
  });
});
