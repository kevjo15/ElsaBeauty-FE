import { expect, test, type Page } from "@playwright/test";
import { expectNoSeriousAccessibilityViolations } from "./accessibility";

const adminToken = [
  btoa(JSON.stringify({ alg: "none", typ: "JWT" })),
  btoa(JSON.stringify({
    sub: "admin-1",
    email: "admin@example.test",
    role: "Admin",
    exp: 4_102_444_800,
  })),
  "admin-browser-smoke",
].join(".");

type AuditQuery = {
  from: string | null;
  to: string | null;
  action: string | null;
  page: string | null;
};

async function installAdminFixtures(
  page: Page,
  onInvite: (body: unknown) => void,
  onReceptionBooking: (body: unknown) => void = () => undefined,
  auditQueries: AuditQuery[] = []
) {
  let receptionStatus = "Active";
  const receptionBookings: Array<Record<string, unknown>> = [{
    id: "booking-1",
    userId: "customer-1",
    serviceId: "service-1",
    employeeId: "employee-1",
    startTime: "2026-07-24T10:00:00",
    endTime: "2026-07-24T11:00:00",
    status: receptionStatus,
    paymentStatus: "None",
    source: "CustomerOnline",
    customerName: "Kund Ett",
    employeeName: "Elsa Behandlare",
    serviceName: "Ansiktsbehandling",
  }];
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
    if (path === "/api/auth/refresh") return route.fulfill({ json: { accessToken: adminToken } });
    if (path === "/api/me") return route.fulfill({ json: {
      userId: "admin-1", email: "admin@example.test", role: "Admin", firstName: "Admin", lastName: "User",
    }});
    if (path === "/api/me/business-context") return route.fulfill({ json: {
      tenant: { id: "tenant-1", name: "Elsa Beauty", slug: "elsa-beauty" },
      organization: { id: "organization-1", name: "Elsa Beauty", slug: "elsa-beauty" },
      location: { id: "location-1", name: "Huvudsalong", slug: "default", timeZoneId: "Europe/Stockholm" },
      memberships: { tenantRole: "Owner", organizationRole: "Administrator", locationRole: "Manager" },
    }});
    if (path === "/api/me/business-context/locations") return route.fulfill({ json: [{
      id: "location-1", name: "Huvudsalong", slug: "default", timeZoneId: "Europe/Stockholm",
    }] });
    if (path === "/api/admin/organization/profile" && request.method() === "GET") {
      return route.fulfill({ json: {
        name: "Elsa Beauty", slug: "elsa-beauty", logoUrl: null,
        primaryColor: "#8E3F58", accentColor: "#C25E76",
        contactEmail: null, contactPhone: null,
      }});
    }
    if (path === "/api/admin/organization/locations" && request.method() === "GET") {
      return route.fulfill({ json: [{
        id: "location-1", name: "Huvudsalong", slug: "default", timeZoneId: "Europe/Stockholm",
        addressLine1: null, addressLine2: null, postalCode: null, city: null,
        countryCode: null, contactEmail: null, contactPhone: null,
        visitInstructions: null, isPublic: false,
        isDefault: true, isActive: true, employeeCount: 0,
      }] });
    }
    if (path === "/api/admin/organization/audit" && request.method() === "GET") {
      const query = new URL(request.url()).searchParams;
      auditQueries.push({
        from: query.get("from"),
        to: query.get("to"),
        action: query.get("action"),
        page: query.get("page"),
      });
      return route.fulfill({ json: {
        entries: [
          {
            id: "event-1",
            action: "booking.cancelled",
            targetType: "Booking",
            targetId: "booking-1",
            outcome: "Success",
            actorType: "User",
            actorId: "admin-1",
            occurredAtUtc: "2026-08-14T08:30:00Z",
            metadata: null,
          },
          {
            // En händelse gränssnittet inte har svensk text för. Den ska visas
            // som den lagras, inte döljas.
            id: "event-2",
            action: "something.not_yet_named",
            targetType: "Organization",
            targetId: "organization-1",
            outcome: "Success",
            actorType: "System",
            actorId: null,
            occurredAtUtc: "2026-08-14T21:45:00Z",
            metadata: '{"format":"csv"}',
          },
        ],
        totalCount: 2,
        page: 1,
        pageSize: 25,
      } });
    }
    if (path === "/api/admin/organization/staff" && request.method() === "GET") {
      return route.fulfill({ json: [] });
    }
    if (path === "/api/admin/organization/locations/location-1/readiness") {
      return route.fulfill({ json: {
        locationId: "location-1", locationName: "Huvudsalong", activeServiceCount: 7,
        assignedEmployeeCount: 0, eligibleEmployeeCount: 0, scheduledEmployeeCount: 0,
        bookableEmployeeCount: 0, isBookingReady: false,
        missingRequirements: ["assigned_employee", "service_eligibility", "future_work_day"],
      }});
    }
    if (path === "/api/admin/organization/staff/invitations" && request.method() === "POST") {
      onInvite(request.postDataJSON());
      return route.fulfill({ json: { emailSent: true } });
    }
    if (path === "/api/bookings/reception/day" && request.method() === "GET") {
      receptionBookings[0].status = receptionStatus;
      return route.fulfill({ json: receptionBookings });
    }
    if (path === "/api/bookings/reception/customers" && request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      return route.fulfill({ json: {
        id: "customer-2",
        ...body,
        hasLinkedAccount: false,
      } });
    }
    if (path === "/api/bookings/reception/customers" && request.method() === "GET") {
      return route.fulfill({ json: [] });
    }
    if (path === "/api/services" && request.method() === "GET") {
      return route.fulfill({ json: [{
        id: "service-1",
        name: "Ansiktsbehandling",
        description: "",
        duration: "00:45:00",
        price: 850,
        imageUrl: "",
      }] });
    }
    if (path === "/api/users/employees" && request.method() === "GET") {
      return route.fulfill({ json: [{
        id: "employee-1",
        firstName: "Elsa",
        lastName: "Behandlare",
        email: "elsa@example.test",
      }] });
    }
    if (path === "/api/bookings/availability" && request.method() === "GET") {
      const date = new URL(request.url()).searchParams.get("date");
      return route.fulfill({ json: [{
        date,
        availableSlots: [{
          startTime: `${date}T12:00:00`,
          endTime: `${date}T12:45:00`,
          isAvailable: true,
        }],
      }] });
    }
    if (path === "/api/bookings/reception/bookings" && request.method() === "POST") {
      const body = request.postDataJSON() as Record<string, unknown>;
      onReceptionBooking(body);
      const created = {
        id: "booking-2",
        ...body,
        endTime: String(body.startTime).replace("12:00:00", "12:45:00"),
        status: "Active",
        paymentStatus: "None",
        customerName: "Dropin Kund",
        employeeName: "Elsa Behandlare",
        serviceName: "Ansiktsbehandling",
      };
      receptionBookings.push(created);
      return route.fulfill({ json: created });
    }
    if (path === "/api/bookings/booking-1/workflow-status" && request.method() === "PUT") {
      const body = request.postDataJSON() as { status: string };
      receptionStatus = body.status;
      return route.fulfill({ json: {
        id: "booking-1",
        userId: "customer-1",
        serviceId: "service-1",
        employeeId: "employee-1",
        startTime: "2026-07-24T10:00:00",
        endTime: "2026-07-24T11:00:00",
        status: receptionStatus,
        paymentStatus: "None",
        customerName: "Kund Ett",
        employeeName: "Elsa Behandlare",
        serviceName: "Ansiktsbehandling",
      } });
    }
    return route.fulfill({ json: [] });
  });
}

test("admin invites staff and sees clear booking status on mobile", async ({ page, context }) => {
  await context.addCookies([{
    name: "refreshToken", value: "admin-session", domain: "127.0.0.1", path: "/",
    httpOnly: true, sameSite: "Lax",
  }]);
  await page.setViewportSize({ width: 390, height: 844 });
  let inviteBody: Record<string, unknown> | undefined;
  await installAdminFixtures(page, (body) => { inviteBody = body as Record<string, unknown>; });

  await page.goto("/admin/locations");
  await expect(page.getByRole("heading", { name: "Platser", exact: true })).toBeVisible();
  const setupOverview = page.getByRole("region", { name: "Gör salongen bokningsklar" });
  await expect(setupOverview).toBeVisible();
  await expect(setupOverview).not.toContainText(
    /backend|readiness|serverkontext|runtime|TBD|betalningsägarskap|kommersiell aktivering/i
  );
  await expect(
    page.getByLabel("Platser och personal").getByText("Att göra kvar")
  ).toBeVisible();
  const nextAction = page.getByRole("link", { name: "Bjud in medarbetare" });
  await expect(nextAction).toHaveAttribute("href", "#invite-staff");
  await nextAction.click();
  await expect(page).toHaveURL(/#invite-staff$/);
  await page.getByRole("textbox", { name: "Förnamn" }).fill("Grace");
  await page.getByRole("textbox", { name: "Efternamn" }).fill("Hopper");
  await page.getByRole("textbox", { name: "E-postadress" }).fill("grace@example.test");
  await page.getByRole("button", { name: "Skicka inbjudan" }).click();

  await expect(page.getByRole("status").filter({
    hasText: /åtkomsten är skapad och mejlet har skickats/i,
  })).toBeVisible();
  // Behörigheten ingår i kontraktet sedan en inbjudan kan dela ut mer än
  // medarbetarrollen. Employee är formulärets utgångsläge.
  expect(inviteBody).toEqual({
    locationId: "location-1",
    firstName: "Grace",
    lastName: "Hopper",
    email: "grace@example.test",
    role: "Employee",
  });
  await expectNoSeriousAccessibilityViolations(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("desktop invitation form keeps labels above bounded controls with a separate action row", async ({ page, context }) => {
  await context.addCookies([{
    name: "refreshToken", value: "admin-session", domain: "127.0.0.1", path: "/",
    httpOnly: true, sameSite: "Lax",
  }]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await installAdminFixtures(page, () => undefined);

  await page.goto("/admin/locations");

  const locationName = page.getByRole("textbox", { name: "Platsens namn" });
  const locationNameLabel = locationName.locator("xpath=preceding-sibling::span");
  const firstName = page.getByRole("textbox", { name: "Förnamn" });
  const lastName = page.getByRole("textbox", { name: "Efternamn" });
  const email = page.getByRole("textbox", { name: "E-postadress" });
  const location = page.getByRole("combobox", { name: "Plats" });
  const action = page.getByRole("button", { name: "Skicka inbjudan" });
  const firstLabel = firstName.locator("xpath=preceding-sibling::span");

  const [locationNameBox, locationNameLabelBox, firstBox, lastBox, emailBox, locationBox, actionBox, labelBox] = await Promise.all([
    locationName.boundingBox(), locationNameLabel.boundingBox(),
    firstName.boundingBox(), lastName.boundingBox(), email.boundingBox(), location.boundingBox(),
    action.boundingBox(), firstLabel.boundingBox(),
  ]);

  expect(locationNameBox).not.toBeNull();
  expect(locationNameLabelBox).not.toBeNull();
  expect(firstBox).not.toBeNull();
  expect(lastBox).not.toBeNull();
  expect(emailBox).not.toBeNull();
  expect(locationBox).not.toBeNull();
  expect(actionBox).not.toBeNull();
  expect(labelBox).not.toBeNull();
  expect(locationNameBox!.y - (locationNameLabelBox!.y + locationNameLabelBox!.height)).toBeGreaterThan(6);
  expect(Math.abs(firstBox!.y - lastBox!.y)).toBeLessThan(3);
  expect(Math.abs(emailBox!.y - locationBox!.y)).toBeLessThan(3);
  expect(firstBox!.width).toBeGreaterThan(350);
  expect(labelBox!.y + labelBox!.height).toBeLessThan(firstBox!.y);
  expect(actionBox!.y).toBeGreaterThan(emailBox!.y + emailBox!.height + 20);

  // Behörighetsväljaren är ett eget fält med etiketten ovanför, som de andra.
  const role = page.getByRole("combobox", { name: "Behörighet" });
  const roleBox = await role.boundingBox();
  expect(roleBox).not.toBeNull();
  expect(roleBox!.y).toBeGreaterThan(locationBox!.y);

  await expect(page.getByText("Organisation:").locator("..")).toContainText("Elsa Beauty");
  await expect(page.getByText("Plats:").locator("..")).toContainText("Huvudsalong");
  await expectNoSeriousAccessibilityViolations(page);
});

test("today's visits move through the workday without claiming payment", async ({ page, context }) => {
  await context.addCookies([{
    name: "refreshToken", value: "admin-session", domain: "127.0.0.1", path: "/",
    httpOnly: true, sameSite: "Lax",
  }]);
  await page.setViewportSize({ width: 390, height: 844 });
  let receptionBookingBody: Record<string, unknown> | undefined;
  await installAdminFixtures(
    page,
    () => undefined,
    (body) => { receptionBookingBody = body as Record<string, unknown>; }
  );

  // Incheckningen och kundbokningen bor i översikten sedan receptionssidan
  // togs bort — administratören hade den tidigare som egen meny.
  await page.goto("/admin");

  const visits = page.getByRole("region", { name: "Dagens besök" });
  await expect(visits.getByRole("heading", { name: "Dagens besök" })).toBeVisible();
  await expect(visits.getByText("Kund Ett").first()).toBeVisible();
  await expect(visits.getByText("Betalning på plats")).toBeVisible();

  await page.getByRole("button", { name: "Markera anlänt" }).click();
  await expect(visits.getByRole("listitem").getByText("Anlänt", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Starta behandling" }).click();
  await expect(visits.getByRole("listitem").getByText("Pågår", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Markera klar" }).click();

  const dialog = page.getByRole("dialog", { name: "Markera besöket som klart" });
  await expect(dialog).toContainText("Betalning på plats registreras inte");
  await dialog.getByRole("button", { name: "Markera klar" }).click();

  await expect(visits.getByRole("listitem").getByText("Klar", { exact: true })).toBeVisible();
  await expect(visits.getByText("Betalning på plats")).toBeVisible();

  await page.getByRole("button", { name: "Boka kund" }).click();
  const bookingDialog = page.getByRole("dialog", { name: "Boka kund" });
  await bookingDialog.getByRole("button", { name: "Drop-in" }).click();
  await bookingDialog.getByRole("button", { name: "Ny kund" }).click();
  await bookingDialog.getByLabel("Förnamn").fill("Dropin");
  await bookingDialog.getByLabel("Efternamn").fill("Kund");
  await bookingDialog.getByLabel("Telefon").fill("0701234567");
  await bookingDialog.getByRole("button", { name: "Spara kund" }).click();
  await expect(bookingDialog.getByText("Dropin Kund")).toBeVisible();
  await bookingDialog.getByLabel("Behandling").selectOption("service-1");
  await bookingDialog.getByLabel("Medarbetare").selectOption("employee-1");
  await bookingDialog.getByLabel("Ledig tid").selectOption({ label: "12:00" });
  const selectedDate = await bookingDialog.getByLabel("Datum").inputValue();
  await bookingDialog.getByRole("button", { name: "Lägg till drop-in" }).click();

  await expect.poll(() => receptionBookingBody).toEqual({
    customerRecordId: "customer-2",
    serviceId: "service-1",
    employeeId: "employee-1",
    startTime: `${selectedDate}T12:00:00`,
    source: "WalkIn",
  });
  // Besökslistan laddar om efter tillägget och visar då "Hämtar besök…", som
  // också har rollen status. Båda är korrekt ARIA, men en osållad getByRole
  // matchar då två element och faller på strict mode — intermittent, beroende
  // på om omladdningen hunnit klart. Assertionen pekar därför ut kvittensen.
  await expect(
    page.getByRole("status").filter({ hasText: "Drop-in för Dropin Kund kl. 12:00 är tillagd" })
  ).toBeVisible();
  await expect(visits.getByText("Dropin Kund").first()).toBeVisible();
  await expectNoSeriousAccessibilityViolations(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("invited employee activates account without leaving the token in the address bar", async ({ page }) => {
  let body: Record<string, unknown> | undefined;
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
    if (path === "/api/auth/staff-invitations/accept") {
      body = request.postDataJSON() as Record<string, unknown>;
      return route.fulfill({ json: { message: "ok" } });
    }
    if (path === "/api/auth/refresh") return route.fulfill({ status: 401, json: {} });
    return route.fulfill({ json: [] });
  });

  await page.goto("/accept-staff-invitation?userId=user-1&token=secret-token");
  await expect(page.getByRole("heading", { name: "Aktivera medarbetarkonto" })).toBeVisible();
  await expect(page).toHaveURL(/\/accept-staff-invitation$/);
  const password = page.getByLabel("Lösenord", { exact: true });
  const confirmation = page.getByLabel("Bekräfta lösenord", { exact: true });
  const action = page.getByRole("button", { name: "Aktivera konto" });
  const passwordLabel = password.locator("xpath=preceding-sibling::span");
  const [passwordBox, confirmationBox, actionBox, labelBox] = await Promise.all([
    password.boundingBox(), confirmation.boundingBox(), action.boundingBox(), passwordLabel.boundingBox(),
  ]);
  expect(passwordBox).not.toBeNull();
  expect(confirmationBox).not.toBeNull();
  expect(actionBox).not.toBeNull();
  expect(labelBox).not.toBeNull();
  expect(Math.abs(passwordBox!.x - confirmationBox!.x)).toBeLessThan(3);
  expect(Math.abs(passwordBox!.width - confirmationBox!.width)).toBeLessThan(3);
  expect(passwordBox!.width).toBeGreaterThan(300);
  expect(labelBox!.y + labelBox!.height).toBeLessThan(passwordBox!.y);
  expect(actionBox!.y).toBeGreaterThan(confirmationBox!.y + confirmationBox!.height + 20);

  await password.fill("StrongPass1!");
  await confirmation.fill("StrongPass1!");
  await expectNoSeriousAccessibilityViolations(page);
  await page.getByRole("button", { name: "Aktivera konto" }).click();

  await expect(page.getByRole("heading", { name: "Kontot är aktiverat" })).toBeVisible();
  expect(body).toEqual({
    userId: "user-1",
    token: "secret-token",
    password: "StrongPass1!",
    confirmPassword: "StrongPass1!",
  });
});

/**
 * Händelseloggen hade ingen webbläsartäckning alls. Kontrastfelet i
 * platsformuläret fångades bara för att det formuläret ligger i den här sviten;
 * loggens kontrast rättades analogt, inte uppmätt. Det här testet mäter den —
 * och kräver samtidigt att en händelse utan svensk text ändå visas, eftersom en
 * logg som tyst tappar rader är värre än en ful.
 */
test("the event log renders every row and passes the accessibility bar", async ({ page, context }) => {
  await context.addCookies([{
    name: "refreshToken", value: "admin-session", domain: "127.0.0.1", path: "/",
    httpOnly: true, sameSite: "Lax",
  }]);
  const auditQueries: AuditQuery[] = [];
  await installAdminFixtures(page, () => undefined, () => undefined, auditQueries);

  await page.goto("/admin/handelselogg");
  // Sidrubriken och kortets rubrik heter båda samma sak; sidrubriken räknas.
  await expect(page.getByRole("heading", { name: "Händelselogg", level: 1 })).toBeVisible();

  const table = page.getByRole("table");
  await expect(table.getByText("Bokning avbokad")).toBeVisible();
  await expect(table.getByText("something.not_yet_named")).toBeVisible();

  // Ett datumfilter ska begära den valda dagen och börja om på första sidan.
  await page.getByLabel("Från och med").fill("2026-08-14");
  await expect.poll(() => auditQueries.at(-1)?.from).toBeTruthy();
  expect(auditQueries.at(-1)?.page).toBe("1");

  await expectNoSeriousAccessibilityViolations(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
