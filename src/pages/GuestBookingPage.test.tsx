import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const guestMocks = vi.hoisted(() => ({
  createBooking: vi.fn(),
  getEmployees: vi.fn(),
  useServices: vi.fn(),
  useTimeSlots: vi.fn(),
  useAuth: vi.fn(),
  startGuestBookingSession: vi.fn(),
  verifyGuestBookingSession: vi.fn(),
  completeGuestBooking: vi.fn(),
  getPublicBookableEmployees: vi.fn(),
}));

vi.mock("@/services/api", () => ({ createBooking: guestMocks.createBooking }));
vi.mock("@/services/api/userAPI", () => ({ getEmployees: guestMocks.getEmployees }));
vi.mock("@/hooks/useServices", () => ({ useServices: guestMocks.useServices }));
vi.mock("@/hooks/useTimeSlots", () => ({ useTimeSlots: guestMocks.useTimeSlots }));
vi.mock("@/services/api/authContext", () => ({ useAuth: guestMocks.useAuth }));
vi.mock("@/services/stripe", () => ({ isStripeEnabled: true, stripePromise: null }));
vi.mock("@/services/api/guestBookingAPI", () => ({
  startGuestBookingSession: guestMocks.startGuestBookingSession,
  verifyGuestBookingSession: guestMocks.verifyGuestBookingSession,
  completeGuestBooking: guestMocks.completeGuestBooking,
  getPublicBookableEmployees: guestMocks.getPublicBookableEmployees,
}));
vi.mock("@/components/layout/main-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/layout/public-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/booking/DateSelector", () => ({
  default: ({ onDateChange }: { onDateChange: (date: Date) => void }) => (
    <button type="button" onClick={() => onDateChange(new Date(2026, 7, 10, 12))}>
      Välj testdatum
    </button>
  ),
}));
vi.mock("@/components/booking/PaymentChoiceModal", () => ({
  default: ({ isOpen }: { isOpen: boolean }) =>
    isOpen ? <p>Betalvalet öppnades</p> : null,
}));

import BookingPage from "./BookingPage";

const service = {
  id: "service-1",
  name: "Ansiktsbehandling",
  description: "En testbehandling",
  duration: "01:00:00",
  price: 950,
  imageUrl: "/service.webp",
};

const employee = {
  id: "employee-1",
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
};

const slot = {
  startTime: "2026-08-10T10:00:00",
  endTime: "2026-08-10T11:00:00",
  isAvailable: true,
};

const renderBookingPage = () =>
  render(
    <MemoryRouter initialEntries={["/bookings"]}>
      <Routes>
        <Route path="/bookings" element={<BookingPage />} />
        <Route path="/register" element={<p>Registreringssidan</p>} />
      </Routes>
    </MemoryRouter>
  );

const selectServiceEmployeeDateAndSlot = async (
  user: ReturnType<typeof userEvent.setup>
) => {
  await user.click(await screen.findByText("Ansiktsbehandling"));
  await user.click(screen.getByRole("button", { name: "Nästa" }));
  await user.click(await screen.findByText("Ada Lovelace"));
  await user.click(screen.getByRole("button", { name: "Nästa" }));
  await user.click(screen.getByRole("button", { name: "Välj testdatum" }));
  await user.click(screen.getByRole("button", { name: "Nästa" }));
  await user.click(screen.getByRole("button", { name: "10:00 - 11:00" }));
  await user.click(screen.getByRole("button", { name: "Bekräfta bokning" }));
};

describe("guest booking without an account", () => {
  beforeEach(() => {
    sessionStorage.clear();
    guestMocks.useAuth.mockReturnValue({ user: null });
    guestMocks.useServices.mockReturnValue({
      services: [service],
      error: null,
      loading: false,
    });
    guestMocks.getEmployees.mockResolvedValue([employee]);
    guestMocks.getPublicBookableEmployees.mockResolvedValue([employee]);
    guestMocks.useTimeSlots.mockImplementation(
      (
        _serviceId: string | undefined,
        _employeeId: string | undefined,
        date: Date | undefined
      ) => ({
        availableSlots: date ? [slot] : [],
        loading: false,
        error: null,
      })
    );
    guestMocks.startGuestBookingSession.mockResolvedValue({
      sessionId: "session-1",
      maskedEmail: "g***@exempel.test",
      codeExpiresAtUtc: "2026-08-01T10:10:00Z",
      sessionExpiresAtUtc: "2026-08-01T10:20:00Z",
      attemptsRemaining: 5,
    });
    guestMocks.verifyGuestBookingSession.mockResolvedValue({
      sessionId: "session-1",
      sessionExpiresAtUtc: "2026-08-01T10:20:00Z",
    });
    guestMocks.completeGuestBooking.mockResolvedValue({
      booking: {
        serviceName: "Ansiktsbehandling",
        employeeName: "Ada Lovelace",
        startTime: "2026-08-10T10:00:00",
        endTime: "2026-08-10T11:00:00",
        price: 950,
        status: "Active",
        canCancel: true,
      },
      managementLinkSent: true,
    });
  });

  it("books through verified contact details and never touches the payment step", async () => {
    const user = userEvent.setup();
    renderBookingPage();

    await selectServiceEmployeeDateAndSlot(user);

    // Gästen möts av kontaktsteget, inte av betalvalet eller inloggning.
    expect(await screen.findByRole("heading", { name: "Dina uppgifter" })).toBeVisible();
    expect(screen.queryByText("Betalvalet öppnades")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Förnamn"), "Gustav");
    await user.type(screen.getByLabelText("Efternamn"), "Gäst");
    await user.type(screen.getByLabelText("E-post"), "gustav@exempel.test");
    await user.type(screen.getByLabelText("Mobilnummer"), "070-123 45 67");
    await user.click(screen.getByRole("button", { name: "Skicka kod" }));

    await waitFor(() =>
      expect(guestMocks.startGuestBookingSession).toHaveBeenCalledWith({
        serviceId: "service-1",
        employeeId: "employee-1",
        startTime: "2026-08-10T10:00:00",
        contact: {
          firstName: "Gustav",
          lastName: "Gäst",
          email: "gustav@exempel.test",
          phoneNumber: "070-123 45 67",
        },
      })
    );

    expect(
      await screen.findByRole("heading", { name: "Bekräfta din e-post" })
    ).toBeVisible();
    expect(screen.getByText(/g\*\*\*@exempel\.test/)).toBeVisible();
    expect(screen.getByText(/inte bokad förrän/i)).toBeVisible();

    await user.type(screen.getByLabelText("Kod från mejlet"), "123456");
    await user.click(screen.getByRole("button", { name: "Bekräfta och boka" }));

    await waitFor(() =>
      expect(guestMocks.verifyGuestBookingSession).toHaveBeenCalledWith(
        "session-1",
        "123456"
      )
    );
    expect(guestMocks.completeGuestBooking).toHaveBeenCalledWith("session-1");

    // Bekräftelsen berättar om den mejlade länken och erbjuder konto frivilligt.
    expect(await screen.findByRole("heading", { name: "Din tid är bokad" })).toBeVisible();
    expect(screen.getByText(/mejlat en personlig länk/i)).toBeVisible();
    expect(screen.getByRole("button", { name: "Skapa konto" })).toBeVisible();

    // Den inloggade vägen används aldrig för en gäst — varken bokning eller
    // den token-skyddade medarbetarlistan.
    expect(guestMocks.createBooking).not.toHaveBeenCalled();
    expect(guestMocks.getEmployees).not.toHaveBeenCalled();
    expect(guestMocks.getPublicBookableEmployees).toHaveBeenCalledWith("service-1");
    expect(screen.queryByText("Betalvalet öppnades")).not.toBeInTheDocument();
    expect(sessionStorage.getItem("elsabeauty_booking_draft")).toBeNull();
  });

  it("requires a valid email and a mobile number before a code is requested", async () => {
    const user = userEvent.setup();
    renderBookingPage();

    await selectServiceEmployeeDateAndSlot(user);
    await user.type(screen.getByLabelText("Förnamn"), "Gustav");
    await user.type(screen.getByLabelText("Efternamn"), "Gäst");
    await user.type(screen.getByLabelText("E-post"), "inte-en-adress");
    await user.click(screen.getByRole("button", { name: "Skicka kod" }));

    expect(await screen.findByText("Ange en giltig e-postadress.")).toBeVisible();
    expect(screen.getByText("Ange ditt mobilnummer.")).toBeVisible();
    expect(guestMocks.startGuestBookingSession).not.toHaveBeenCalled();

    // Giltig e-post räcker inte — numret krävs också.
    await user.clear(screen.getByLabelText("E-post"));
    await user.type(screen.getByLabelText("E-post"), "gustav@exempel.test");
    await user.click(screen.getByRole("button", { name: "Skicka kod" }));
    expect(await screen.findByText("Ange ditt mobilnummer.")).toBeVisible();
    expect(guestMocks.startGuestBookingSession).not.toHaveBeenCalled();
  });

  it("returns the guest to the time step when the slot is lost while verifying", async () => {
    const user = userEvent.setup();
    guestMocks.completeGuestBooking.mockRejectedValue({
      response: { data: "Tiden är inte längre tillgänglig. Välj en annan tid." },
    });
    renderBookingPage();

    await selectServiceEmployeeDateAndSlot(user);
    await user.type(screen.getByLabelText("Förnamn"), "Gustav");
    await user.type(screen.getByLabelText("Efternamn"), "Gäst");
    await user.type(screen.getByLabelText("E-post"), "gustav@exempel.test");
    await user.type(screen.getByLabelText("Mobilnummer"), "070-123 45 67");
    await user.click(screen.getByRole("button", { name: "Skicka kod" }));
    await user.type(
      await screen.findByLabelText("Kod från mejlet"),
      "123456"
    );
    await user.click(screen.getByRole("button", { name: "Bekräfta och boka" }));

    expect(
      await screen.findByText("Tiden är inte längre tillgänglig. Välj en annan tid.")
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Steg 4: Välj tid" })).toHaveAttribute(
      "aria-current",
      "step"
    );
    expect(screen.queryByRole("heading", { name: "Din tid är bokad" })).not.toBeInTheDocument();
  });

  it("never shows the guest steps to a signed-in customer, even from a stale draft", async () => {
    // Ett utkast sparat medan besökaren var utloggad får aldrig återuppta ett
    // gäststeg efter inloggning — och kontaktsteget bygger dessutom på en
    // serversession som inte finns kvar.
    sessionStorage.setItem(
      "elsabeauty_booking_draft",
      JSON.stringify({
        serviceId: "service-1",
        serviceName: "Ansiktsbehandling",
        employeeId: "employee-1",
        step: 5,
        savedAt: Date.now(),
      })
    );
    guestMocks.useAuth.mockReturnValue({ user: { id: "customer-1" } });

    const user = userEvent.setup();
    renderBookingPage();

    await user.click(await screen.findByRole("button", { name: "Fortsätt" }));

    expect(
      screen.queryByRole("heading", { name: "Dina uppgifter" })
    ).not.toBeInTheDocument();
    // Utkastet återupptar valen, inte gäststegen.
    expect(screen.getByRole("button", { name: "Steg 4: Välj tid" })).toHaveAttribute(
      "aria-current",
      "step"
    );
  });

  it("keeps the signed-in payment flow unchanged", async () => {
    const user = userEvent.setup();
    guestMocks.useAuth.mockReturnValue({ user: { id: "customer-1" } });
    renderBookingPage();

    await selectServiceEmployeeDateAndSlot(user);
    await user.click(await screen.findByRole("button", { name: "Bekräfta" }));

    expect(await screen.findByText("Betalvalet öppnades")).toBeVisible();
    expect(guestMocks.startGuestBookingSession).not.toHaveBeenCalled();
    // En inloggad kund använder fortsatt den skyddade listan.
    expect(guestMocks.getEmployees).toHaveBeenCalledWith("service-1");
    expect(guestMocks.getPublicBookableEmployees).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("heading", { name: "Dina uppgifter" })
    ).not.toBeInTheDocument();
  });
});
