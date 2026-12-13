import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const bookingMocks = vi.hoisted(() => ({
  createBooking: vi.fn(),
  getEmployees: vi.fn(),
  useServices: vi.fn(),
  useTimeSlots: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock("@/services/api", () => ({ createBooking: bookingMocks.createBooking }));
vi.mock("@/services/api/userAPI", () => ({ getEmployees: bookingMocks.getEmployees }));
vi.mock("@/hooks/useServices", () => ({ useServices: bookingMocks.useServices }));
vi.mock("@/hooks/useTimeSlots", () => ({ useTimeSlots: bookingMocks.useTimeSlots }));
vi.mock("@/services/api/authContext", () => ({ useAuth: bookingMocks.useAuth }));
vi.mock("@/services/stripe", () => ({ isStripeEnabled: false, stripePromise: null }));
vi.mock("@/components/layout/main-layout", () => ({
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
  default: () => null,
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

describe("BookingPage existing happy path", () => {
  beforeEach(() => {
    sessionStorage.clear();
    bookingMocks.useAuth.mockReturnValue({ user: { id: "customer-1" } });
    bookingMocks.useServices.mockReturnValue({
      services: [service],
      error: null,
      loading: false,
    });
    bookingMocks.getEmployees.mockResolvedValue([employee]);
    bookingMocks.useTimeSlots.mockImplementation(
      (_serviceId: string | undefined, _employeeId: string | undefined, date: Date | undefined) => ({
        availableSlots: date ? [slot] : [],
        loading: false,
        error: null,
      })
    );
    bookingMocks.createBooking.mockResolvedValue({ id: "booking-1" });
  });

  it("creates the selected booking and navigates to its confirmation", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/bookings"]}>
        <Routes>
          <Route path="/bookings" element={<BookingPage />} />
          <Route
            path="/booking-confirmation/:bookingId"
            element={<p>Bokningen är klar</p>}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1, name: "Boka tid" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Steg 1: Välj behandling" })).toHaveAttribute(
      "aria-current",
      "step"
    );
    await user.click(await screen.findByText("Ansiktsbehandling"));
    await user.click(screen.getByRole("button", { name: "Nästa" }));
    await waitFor(() => expect(bookingMocks.getEmployees).toHaveBeenCalledWith("service-1"));
    expect(screen.getByRole("button", { name: "Steg 2: Välj medarbetare" })).toHaveAttribute(
      "aria-current",
      "step"
    );
    await user.click(await screen.findByText("Ada Lovelace"));
    await user.click(screen.getByRole("button", { name: "Nästa" }));
    await user.click(screen.getByRole("button", { name: "Välj testdatum" }));
    await user.click(screen.getByRole("button", { name: "Nästa" }));
    await user.click(screen.getByRole("button", { name: "10:00 - 11:00" }));
    await user.click(screen.getByRole("button", { name: "Bekräfta bokning" }));
    await user.click(screen.getByRole("button", { name: "Bekräfta" }));

    await waitFor(() =>
      expect(bookingMocks.createBooking).toHaveBeenCalledWith({
        userId: "customer-1",
        serviceId: "service-1",
        employeeId: "employee-1",
        startTime: "2026-08-10T10:00:00",
        endTime: "2026-08-10T11:00:00",
        paymentMethodId: undefined,
        paymentIntentId: undefined,
      })
    );
    expect(await screen.findByText("Bokningen är klar")).toBeInTheDocument();
    expect(sessionStorage.getItem("elsabeauty_booking_draft")).toBeNull();
  });

  it("shows employee discovery failure and retries without calling it empty", async () => {
    const user = userEvent.setup();
    bookingMocks.getEmployees
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValueOnce([employee]);

    render(
      <MemoryRouter initialEntries={["/bookings"]}>
        <Routes>
          <Route path="/bookings" element={<BookingPage />} />
        </Routes>
      </MemoryRouter>
    );

    await user.click(await screen.findByText("Ansiktsbehandling"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kunde inte hämta medarbetare."
    );
    await user.click(screen.getByRole("button", { name: "Försök igen" }));

    await waitFor(() => expect(bookingMocks.getEmployees).toHaveBeenCalledTimes(2));
    expect(bookingMocks.getEmployees).toHaveBeenLastCalledWith("service-1");
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });
});
