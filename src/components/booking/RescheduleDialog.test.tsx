import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const rescheduleMocks = vi.hoisted(() => ({
  getAvailableTimeSlots: vi.fn(),
  rescheduleBooking: vi.fn(),
}));

vi.mock("@/services/api/bookingAPI", () => ({
  getAvailableTimeSlots: rescheduleMocks.getAvailableTimeSlots,
  rescheduleBooking: rescheduleMocks.rescheduleBooking,
}));

import RescheduleDialog from "./RescheduleDialog";

const booking = {
  id: "booking-1",
  serviceId: "service-1",
  employeeId: "employee-1",
  locationSlug: "filialen",
  startTime: "2026-08-10T10:00:00",
  endTime: "2026-08-10T11:00:00",
};

const slot = {
  startTime: "2026-08-10T14:00:00",
  endTime: "2026-08-10T15:00:00",
  isAvailable: true,
};

describe("rescheduling a signed-in customer booking", () => {
  beforeEach(() => {
    rescheduleMocks.getAvailableTimeSlots.mockResolvedValue([slot]);
    rescheduleMocks.rescheduleBooking.mockResolvedValue({ ...booking, ...slot });
  });

  it("keeps the treatment and employee and reloads the list after a move", async () => {
    const user = userEvent.setup();
    const onRescheduled = vi.fn();
    const onClose = vi.fn();

    render(
      <RescheduleDialog
        booking={booking as never}
        onClose={onClose}
        onRescheduled={onRescheduled}
      />
    );

    expect(await screen.findByText(/nuvarande tid är kvar/i)).toBeVisible();
    await waitFor(() =>
      expect(rescheduleMocks.getAvailableTimeSlots).toHaveBeenCalledWith(
        "service-1",
        "employee-1",
        "2026-08-10",
        "filialen"
      )
    );

    await user.click(await screen.findByRole("button", { name: "14:00" }));

    await waitFor(() =>
      expect(rescheduleMocks.rescheduleBooking).toHaveBeenCalledWith(booking, slot)
    );
    expect(onRescheduled).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ignores the old date response when requests finish in reverse order", async () => {
    let resolveOld!: (value: typeof slot[]) => void;
    let resolveNew!: (value: typeof slot[]) => void;
    rescheduleMocks.getAvailableTimeSlots.mockImplementation((_service, _employee, date) =>
      new Promise(resolve => { if (date === "2026-08-10") resolveOld = resolve; else resolveNew = resolve; }));
    render(<RescheduleDialog booking={booking as never} onClose={vi.fn()} onRescheduled={vi.fn()} />);
    await waitFor(() => expect(resolveOld).toBeDefined());
    fireEvent.change(screen.getByLabelText("Datum"), { target: { value: "2026-08-12" } });
    await waitFor(() => expect(resolveNew).toBeDefined());
    await act(async () => resolveNew([{ ...slot, startTime: "2026-08-12T16:00:00" }]));
    expect(await screen.findByRole("button", { name: "16:00" })).toBeVisible();
    await act(async () => resolveOld([slot]));
    expect(screen.getByRole("button", { name: "16:00" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "14:00" })).not.toBeInTheDocument();
  });

  it("keeps the dialog open with the reason when the server refuses the time", async () => {
    const user = userEvent.setup();
    const onRescheduled = vi.fn();
    rescheduleMocks.rescheduleBooking.mockRejectedValue({
      isAxiosError: true,
      response: { data: "Medarbetaren har redan en bokning på den valda tiden." },
    });

    render(
      <RescheduleDialog
        booking={booking as never}
        onClose={vi.fn()}
        onRescheduled={onRescheduled}
      />
    );

    await user.click(await screen.findByRole("button", { name: "14:00" }));

    expect(await screen.findByText(/redan en bokning/i)).toBeVisible();
    expect(onRescheduled).not.toHaveBeenCalled();
  });
});
