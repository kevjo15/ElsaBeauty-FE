import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const bookingMocks = vi.hoisted(() => ({
  getMyBookings: vi.fn(),
  cancelBooking: vi.fn(),
}));

vi.mock("@/services/api", () => bookingMocks);
vi.mock("@/hooks/useServices", () => ({
  useServices: () => ({
    services: [{ id: "service-1", name: "Ansiktsbehandling" }],
  }),
}));
vi.mock("@/hooks/useUnreadCount", () => ({ useUnreadCount: () => 0 }));
vi.mock("@/components/layout/main-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

import BookingsHistoryPage from "./BookingsHistoryPage";

const futureStart = new Date(Date.now() + 48 * 60 * 60 * 1000);
const futureEnd = new Date(futureStart.getTime() + 60 * 60 * 1000);
const booking = {
  id: "booking-1",
  userId: "customer-1",
  serviceId: "service-1",
  employeeId: "employee-1",
  startTime: futureStart.toISOString(),
  endTime: futureEnd.toISOString(),
  paymentStatus: "PaidInFull",
  amountPaid: 950,
  status: "Booked",
};

describe("BookingsHistoryPage cancellation", () => {
  beforeEach(() => {
    bookingMocks.getMyBookings.mockResolvedValue([booking]);
    bookingMocks.cancelBooking.mockResolvedValue(true);
  });

  it("announces loading once and hides visual placeholders", () => {
    bookingMocks.getMyBookings.mockReturnValue(new Promise(() => {}));

    render(<BookingsHistoryPage />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Laddar dina bokningar.");
    expect(status.querySelector("[aria-hidden='true'] .skeleton")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Uppdaterar bokningar" })).toBeDisabled();
  });

  it("shows the existing refund wording and returns focus when the customer keeps the booking", async () => {
    const user = userEvent.setup();
    render(<BookingsHistoryPage />);
    const cancelButton = await screen.findByRole("button", { name: "Avboka" });

    await user.click(cancelButton);

    expect(screen.getByRole("dialog", { name: "Avboka bokningen?" })).toHaveTextContent(
      "950 kr återbetalas till ditt kort"
    );
    expect(screen.getByRole("button", { name: "Behåll bokningen" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Behåll bokningen" }));

    expect(bookingMocks.cancelBooking).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cancelButton).toHaveFocus();
  });

  it("keeps failure in context and removes the booking only after success", async () => {
    bookingMocks.cancelBooking
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const user = userEvent.setup();
    render(<BookingsHistoryPage />);

    await user.click(await screen.findByRole("button", { name: "Avboka" }));
    await user.click(screen.getByRole("button", { name: "Avboka bokningen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Avbokning misslyckades. Försök igen."
    );
    expect(screen.getByText("Ansiktsbehandling")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Avboka bokningen" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(bookingMocks.cancelBooking).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("Ansiktsbehandling")).not.toBeInTheDocument();
  });
});
