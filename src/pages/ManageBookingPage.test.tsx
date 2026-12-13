import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const manageMocks = vi.hoisted(() => ({
  getManagedBooking: vi.fn(),
  cancelManagedBooking: vi.fn(),
  getManagedBookingAvailability: vi.fn(),
  rescheduleManagedBooking: vi.fn(),
  downloadManagedBookingCalendar: vi.fn(),
}));

vi.mock("@/services/api/guestBookingAPI", () => ({
  getManagedBooking: manageMocks.getManagedBooking,
  cancelManagedBooking: manageMocks.cancelManagedBooking,
  getManagedBookingAvailability: manageMocks.getManagedBookingAvailability,
  rescheduleManagedBooking: manageMocks.rescheduleManagedBooking,
  downloadManagedBookingCalendar: manageMocks.downloadManagedBookingCalendar,
}));
vi.mock("@/components/layout/public-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

import ManageBookingPage from "./ManageBookingPage";

const activeBooking = {
  serviceName: "Ansiktsbehandling",
  employeeName: "Ada Lovelace",
  startTime: "2026-08-10T10:00:00",
  endTime: "2026-08-10T11:00:00",
  price: 950,
  status: "Active",
  canCancel: true,
};

const setSearch = (search: string) => {
  window.history.replaceState({}, "", `/boka/hantera${search}`);
};

describe("guest booking management link", () => {
  beforeEach(() => {
    manageMocks.getManagedBooking.mockResolvedValue(activeBooking);
    manageMocks.cancelManagedBooking.mockResolvedValue(undefined);
    manageMocks.downloadManagedBookingCalendar.mockResolvedValue(undefined);
    manageMocks.getManagedBookingAvailability.mockResolvedValue([
      {
        date: "2026-08-11",
        availableSlots: [
          {
            startTime: "2026-08-11T14:00:00",
            endTime: "2026-08-11T15:00:00",
            isAvailable: true,
          },
        ],
      },
    ]);
    manageMocks.rescheduleManagedBooking.mockResolvedValue({
      ...activeBooking,
      startTime: "2026-08-11T14:00:00",
      endTime: "2026-08-11T15:00:00",
    });
  });

  it("reads the booking with the link token and removes it from the address", async () => {
    setSearch("?t=secret-management-token");
    render(
      <MemoryRouter>
        <ManageBookingPage />
      </MemoryRouter>
    );

    await waitFor(() =>
      expect(manageMocks.getManagedBooking).toHaveBeenCalledWith("secret-management-token")
    );
    expect(await screen.findByText("Ansiktsbehandling")).toBeVisible();
    expect(screen.getByText("Ada Lovelace")).toBeVisible();

    // Token får inte ligga kvar i adressen efter att sidan laddats.
    expect(window.location.search).toBe("");
    expect(window.location.pathname).toBe("/boka/hantera");
  });

  it("cancels only after an explicit confirmation", async () => {
    const user = userEvent.setup();
    setSearch("?t=secret-management-token");
    render(
      <MemoryRouter>
        <ManageBookingPage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole("button", { name: "Avboka tiden" }));
    await user.click(screen.getByRole("button", { name: "Behåll tiden" }));
    expect(manageMocks.cancelManagedBooking).not.toHaveBeenCalled();

    manageMocks.getManagedBooking.mockResolvedValue({
      ...activeBooking,
      status: "Cancelled",
      canCancel: false,
    });
    await user.click(screen.getByRole("button", { name: "Avboka tiden" }));
    await user.click(screen.getByRole("button", { name: "Ja, avboka" }));

    await waitFor(() =>
      expect(manageMocks.cancelManagedBooking).toHaveBeenCalledWith(
        "secret-management-token"
      )
    );
    expect(await screen.findByText("Din tid är avbokad.")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Avboka tiden" })
    ).not.toBeInTheDocument();
  });

  it("offers only free slots on the displayed date", async () => {
    manageMocks.getManagedBookingAvailability.mockResolvedValue([
      { date: "2026-08-10", availableSlots: [
        { startTime: "2026-08-10T14:30:00", endTime: "2026-08-10T15:30:00", isAvailable: false },
        { startTime: "2026-08-10T15:00:00", endTime: "2026-08-10T16:00:00", isAvailable: true },
      ] },
      { date: "2026-08-11", availableSlots: [
        { startTime: "2026-08-11T14:00:00", endTime: "2026-08-11T15:00:00", isAvailable: true },
      ] },
    ]);
    const user = userEvent.setup(); setSearch("?t=secret-management-token");
    render(<MemoryRouter><ManageBookingPage /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "Boka om tiden" }));
    expect(await screen.findByRole("button", { name: "15:00" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "14:30" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "14:00" })).not.toBeInTheDocument();
  });

  it("moves the booking to a picked time and keeps the old one until then", async () => {
    const user = userEvent.setup();
    setSearch("?t=secret-management-token");
    render(
      <MemoryRouter>
        <ManageBookingPage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole("button", { name: "Boka om tiden" }));
    expect(await screen.findByText(/nuvarande tid är kvar/i)).toBeVisible();

    fireEvent.change(screen.getByLabelText("Datum"), { target: { value: "2026-08-11" } });
    await user.click(await screen.findByRole("button", { name: "14:00" }));

    await waitFor(() =>
      expect(manageMocks.rescheduleManagedBooking).toHaveBeenCalledWith(
        "secret-management-token",
        "2026-08-11T14:00:00"
      )
    );
    // Den nya tiden visas, och avbokning rördes aldrig.
    expect(await screen.findByText(/11 augusti 2026/)).toBeVisible();
    expect(manageMocks.cancelManagedBooking).not.toHaveBeenCalled();
  });

  it("keeps the current time when the server refuses the new one", async () => {
    const user = userEvent.setup();
    manageMocks.rescheduleManagedBooking.mockRejectedValue({
      isAxiosError: true,
      response: { data: "Tiden är inte tillgänglig. Välj en annan tid." },
    });
    setSearch("?t=secret-management-token");
    render(
      <MemoryRouter>
        <ManageBookingPage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole("button", { name: "Boka om tiden" }));
    fireEvent.change(screen.getByLabelText("Datum"), { target: { value: "2026-08-11" } });
    await user.click(await screen.findByRole("button", { name: "14:00" }));

    expect(await screen.findByText(/inte tillgänglig/i)).toBeVisible();
    // Ursprungstiden står kvar i vyn.
    expect(screen.getByText(/10 augusti 2026/)).toBeVisible();
  });

  it("offers a calendar file for the booking", async () => {
    const user = userEvent.setup();
    setSearch("?t=secret-management-token");
    render(
      <MemoryRouter>
        <ManageBookingPage />
      </MemoryRouter>
    );

    await user.click(await screen.findByRole("button", { name: /Lägg till i kalender/ }));

    await waitFor(() =>
      expect(manageMocks.downloadManagedBookingCalendar).toHaveBeenCalledWith(
        "secret-management-token"
      )
    );
  });

  it("shows a neutral message when the link is missing or no longer valid", async () => {
    setSearch("");
    render(
      <MemoryRouter>
        <ManageBookingPage />
      </MemoryRouter>
    );

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Länken är inte längre giltig/);
    expect(manageMocks.getManagedBooking).not.toHaveBeenCalled();
    // Meddelandet avslöjar inte om bokningen finns eller inte.
    expect(alert).not.toHaveTextContent(/hittades/i);
  });
});
