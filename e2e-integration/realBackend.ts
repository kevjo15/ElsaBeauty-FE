import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const apiBaseUrl = process.env.E2E_REAL_API_BASE_URL ?? "http://localhost:5012/api";
export const backendOrigin = new URL(apiBaseUrl).origin;

export const isApiPath = (url: string, path: string) =>
  new URL(url).pathname === `/api${path}`;

export async function expectBackendReady(request: APIRequestContext) {
  const health = await request.get(`${backendOrigin}/healthz`);
  expect(health.ok(), "The explicitly started backend must be live").toBe(true);

  const ready = await request.get(`${backendOrigin}/ready`);
  expect(ready.ok(), "The backend database must be ready").toBe(true);
}

export async function loginAs(
  page: Page,
  role: "Admin" | "Employee" | "Customer",
) {
  await page.goto("/login");
  await page.getByRole("button", { name: role, exact: true }).click();
  const home = role === "Admin" ? "/admin" : role === "Employee" ? "/employee" : "/dashboard";
  const heading = role === "Admin" ? "Administrativ översikt" : role === "Employee" ? "Min arbetsöversikt" : /Välkommen/;
  await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${home}$`));
}

export async function logout(page: Page) {
  const revoked = page.waitForResponse(
    (response) => isApiPath(response.url(), "/auth/logout") && response.ok(),
  );
  await page.getByRole("button", { name: "Öppna profilmeny" }).click();
  await page.getByRole("button", { name: "Logga ut", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Logga in" })).toBeVisible();
  await revoked;
}
