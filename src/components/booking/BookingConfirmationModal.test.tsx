import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import BookingConfirmationModal from "./BookingConfirmationModal";

const service = {
  id: "service-1",
  name: "Avancerad ansiktsbehandling med lång titel",
  description: "Beskrivning",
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
const sharedProps = {
  selectedService: service,
  selectedEmployee: employee,
  selectedDate: new Date(2026, 7, 10, 12),
  selectedSlot: slot,
  formatTimeSlot: () => "10:00 - 11:00",
};

const ConfirmationHarness = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Bekräfta bokning</button>
      <BookingConfirmationModal
        {...sharedProps}
        isOpen={open}
        loading={false}
        onClose={() => setOpen(false)}
        onConfirm={() => undefined}
      />
    </>
  );
};

describe("BookingConfirmationModal", () => {
  it("labels Swedish booking details and returns focus on Escape", async () => {
    const user = userEvent.setup();
    render(<ConfirmationHarness />);
    const trigger = screen.getByRole("button", { name: "Bekräfta bokning" });

    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Bekräfta din bokning" });
    expect(screen.getByText("Avancerad ansiktsbehandling med lång titel")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("10 augusti 2026")).toBeInTheDocument();
    expect(screen.getByText("10:00 - 11:00")).toBeInTheDocument();
    expect(screen.getByText("950 kr")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Avbryt" })).toHaveFocus();

    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("cannot be dismissed or confirmed while booking creation is active", () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(
      <BookingConfirmationModal
        {...sharedProps}
        isOpen
        loading
        onClose={onClose}
        onConfirm={onConfirm}
      />
    );

    const dialog = screen.getByRole("dialog", { name: "Bekräfta din bokning" });
    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    fireEvent.click(dialog);
    fireEvent.click(screen.getByRole("button", { name: "Bekräftar..." }));

    expect(onClose).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Bekräftar..." })).toBeDisabled();
  });

  it("confirms through the existing parent callback", async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(
      <BookingConfirmationModal
        {...sharedProps}
        isOpen
        loading={false}
        onClose={() => undefined}
        onConfirm={onConfirm}
      />
    );

    await user.click(screen.getByRole("button", { name: "Bekräfta" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
