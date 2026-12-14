import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "../e2e/accessibility";
import {
  apiBaseUrl,
  expectBackendReady,
  isApiPath,
  loginAs,
  logout,
} from "./realBackend";

async function expectAccessibleDarkAndMobileWorkspace(page: Page) {
  const darkThemeToggle = page.locator('label:has(input[aria-label="Byt till mörkt tema"])');
  await darkThemeToggle.click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expectNoSeriousAccessibilityViolations(page);

  await page.setViewportSize({ width: 320, height: 720 });
  const layout = await page.evaluate(() => {
    const viewportWidth = window.innerWidth;
    const overflowingElements = Array.from(document.querySelectorAll<HTMLElement>("body *"))
      .map((element) => ({ element, rect: element.getBoundingClientRect() }))
      .filter(({ rect }) => rect.width > 0 && (rect.left < -0.5 || rect.right > viewportWidth + 0.5));
    const offenders = overflowingElements.slice(0, 12)
      .map(({ element, rect }) => ({
        element: `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ""}`,
        className: element.className.toString().slice(0, 160),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        width: Math.round(rect.width),
      }));
    const ancestorChain: Array<Record<string, string | number>> = [];
    let ancestor: HTMLElement | null = overflowingElements[0]?.element ?? null;
    while (ancestor && ancestorChain.length < 8) {
      const style = getComputedStyle(ancestor);
      const rect = ancestor.getBoundingClientRect();
      ancestorChain.push({
        element: `${ancestor.tagName.toLowerCase()}${ancestor.id ? `#${ancestor.id}` : ""}`,
        className: ancestor.className.toString().slice(0, 120),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        width: Math.round(rect.width),
        overflowX: style.overflowX,
        minWidth: style.minWidth,
        maxWidth: style.maxWidth,
        display: style.display,
      });
      ancestor = ancestor.parentElement;
    }
    return {
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth,
      offenders,
      ancestorChain,
    };
  });
  expect(
    layout.documentWidth,
    `Horizontal overflow: ${JSON.stringify({ offenders: layout.offenders, ancestors: layout.ancestorChain })}`,
  ).toBeLessThanOrEqual(layout.viewportWidth);
  await expectNoSeriousAccessibilityViolations(page);
}

test.beforeEach(async ({ request }) => {
  await expectBackendReady(request);
});

test("restores, authorizes and revokes a real seeded customer session", async ({
  page,
  request,
}) => {
  const observed = {
    services: false,
    bookings: false,
    notifications: false,
    businessContext: false,
    chatHub: false,
    notificationHub: false,
    restored: false,
  };
  let bearerToken: string | undefined;

  page.on("request", (browserRequest) => {
    if (browserRequest.url().startsWith(apiBaseUrl)) {
      bearerToken ??= browserRequest.headers().authorization;
    }
  });
  page.on("response", (response) => {
    const url = response.url();
    const successful = response.ok();
    if (successful && url.includes("/api/services")) observed.services = true;
    if (successful && url.includes("/api/bookings/me")) observed.bookings = true;
    if (successful && url.includes("/api/notifications")) observed.notifications = true;
    if (successful && url.includes("/api/me/business-context")) observed.businessContext = true;
    if (successful && url.includes("/chatHub/negotiate")) observed.chatHub = true;
    if (successful && url.includes("/notificationHub/negotiate")) observed.notificationHub = true;
    if (successful && url.includes("/api/auth/refresh")) observed.restored = true;
  });

  await loginAs(page, "Customer");
  await expect.poll(() => observed.services && observed.bookings && observed.notifications).toBe(true);
  await expect.poll(() => observed.businessContext).toBe(true);
  await expect(page.getByLabel("Aktiv organisation Elsa Beauty, plats Huvudsalong", { exact: true })).toBeVisible();
  await expect.poll(() => observed.chatHub && observed.notificationHub).toBe(true);
  await expect(page.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Medarbetare", exact: true })).toHaveCount(0);
  await expect.poll(() => bearerToken).toMatch(/^Bearer /);

  const forbidden = await request.get(`${apiBaseUrl}/bookings`, {
    headers: { Authorization: bearerToken! },
  });
  expect(forbidden.status(), "Customer must be rejected by the operational booking API").toBe(403);

  await page.reload();
  await expect(page.getByRole("heading", { name: /Välkommen/ })).toBeVisible();
  await expect.poll(() => observed.restored).toBe(true);
  await logout(page);
});

test("opens the real seeded admin workspace with authorized reads", async ({ page }) => {
  await loginAs(page, "Admin");

  const allBookings = page.waitForResponse(
    (response) => isApiPath(response.url(), "/bookings") && response.request().method() === "GET",
  );
  const employees = page.waitForResponse(
    (response) => isApiPath(response.url(), "/users/employees") && response.request().method() === "GET",
  );
  const services = page.waitForResponse(
    (response) => isApiPath(response.url(), "/services") && response.request().method() === "GET",
  );

  await page.goto("/admin/bookings");
  await expect(page.getByRole("heading", { name: "Bokningar", exact: true })).toBeVisible();
  for (const response of await Promise.all([allBookings, employees, services])) {
    expect(response.ok(), `${response.request().method()} ${response.url()} should succeed`).toBe(true);
  }
  await expectNoSeriousAccessibilityViolations(page);
  await expectAccessibleDarkAndMobileWorkspace(page);
  await logout(page);
});

test("opens the real seeded employee workspace with authorized reads", async ({ page }) => {
  await loginAs(page, "Employee");
  await expect(page.getByRole("link", { name: "Admin", exact: true })).toHaveCount(0);

  const assignedBookings = page.waitForResponse(
    (response) => isApiPath(response.url(), "/bookings/assigned") && response.request().method() === "GET",
  );
  const services = page.waitForResponse(
    (response) => isApiPath(response.url(), "/services") && response.request().method() === "GET",
  );

  await page.goto("/employee/bookings");
  await expect(page.getByRole("heading", { name: "Mina bokningar", exact: true })).toBeVisible();
  for (const response of await Promise.all([assignedBookings, services])) {
    expect(response.ok(), `${response.request().method()} ${response.url()} should succeed`).toBe(true);
  }
  await expectNoSeriousAccessibilityViolations(page);
  await expectAccessibleDarkAndMobileWorkspace(page);
  await logout(page);
});
