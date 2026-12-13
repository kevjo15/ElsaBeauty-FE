import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ReceptionBookingDialog from "./ReceptionBookingDialog";

const mocks = vi.hoisted(() => ({
  createReceptionBooking: vi.fn(),
  createReceptionCustomer: vi.fn(),
  getAvailableTimeSlots: vi.fn(),
  searchReceptionCustomers: vi.fn(),
  getAllServices: vi.fn(),
  getEmployees: vi.fn(),
}));

vi.mock("@/services/api/bookingAPI", () => ({
  createReceptionBooking: mocks.createReceptionBooking,
  createReceptionCustomer: mocks.createReceptionCustomer,
  getAvailableTimeSlots: mocks.getAvailableTimeSlots,
  searchReceptionCustomers: mocks.searchReceptionCustomers,
}));
vi.mock("@/services/api/serviceAPI", () => ({
  getAllServices: mocks.getAllServices,
}));
vi.mock("@/services/api/userAPI", () => ({
  getEmployees: mocks.getEmployees,
}));

describe("ReceptionBookingDialog", () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.getAllServices.mockResolvedValue([
      {
        id: "service-1",
        name: "Ansiktsbehandling",
        description: "",
        duration: "00:45:00",
        price: 850,
        imageUrl: "",
      },
    ]);
    mocks.getEmployees.mockResolvedValue([
      {
        id: "employee-1",
        firstName: "Elsa",
        lastName: "Behandlare",
        email: "elsa@example.test",
      },
    ]);
    mocks.getAvailableTimeSlots.mockResolvedValue([
      {
        startTime: "2026-07-25T10:00:00",
        endTime: "2026-07-25T10:45:00",
        isAvailable: true,
      },
    ]);
    mocks.createReceptionCustomer.mockResolvedValue({
      id: "customer-1",
      firstName: "Kund",
      lastName: "Ett",
      phoneNumber: "0701234567",
      hasLinkedAccount: false,
    });
    mocks.createReceptionBooking.mockResolvedValue({
      id: "booking-1",
      customerRecordId: "customer-1",
      serviceId: "service-1",
      employeeId: "employee-1",
      startTime: "2026-07-25T10:00:00",
      endTime: "2026-07-25T10:45:00",
      source: "WalkIn",
      status: "Active",
    });
  });

  it("creates a customer and adds a drop-in using server-backed choices", async () => {
    const user = userEvent.setup();
    const onCreated = vi.fn();
    render(
      <ReceptionBookingDialog
        open
        initialDate="2026-07-25"
        onClose={vi.fn()}
        onCreated={onCreated}
      />
    );
    const dialog = await screen.findByRole("dialog", { name: "Boka kund" });

    await user.click(within(dialog).getByRole("button", { name: "Drop-in" }));
    await user.click(within(dialog).getByRole("button", { name: "Ny kund" }));
    await user.type(within(dialog).getByLabelText("Förnamn"), "Kund");
    await user.type(within(dialog).getByLabelText("Efternamn"), "Ett");
    await user.type(within(dialog).getByLabelText("Telefon"), "0701234567");
    await user.click(within(dialog).getByRole("button", { name: "Spara kund" }));

    await waitFor(() => expect(mocks.createReceptionCustomer).toHaveBeenCalledWith({
      firstName: "Kund",
      lastName: "Ett",
      email: undefined,
      phoneNumber: "0701234567",
    }));
    expect(await within(dialog).findByText("Kund Ett")).toBeVisible();

    await user.selectOptions(
      within(dialog).getByLabelText("Behandling"),
      "service-1"
    );
    await waitFor(() =>
      expect(mocks.getEmployees).toHaveBeenCalledWith("service-1")
    );
    await user.selectOptions(
      within(dialog).getByLabelText("Medarbetare"),
      "employee-1"
    );
    await waitFor(() =>
      expect(mocks.getAvailableTimeSlots).toHaveBeenCalledWith(
        "service-1",
        "employee-1",
        "2026-07-25"
      )
    );
    await user.selectOptions(
      within(dialog).getByLabelText("Ledig tid"),
      "2026-07-25T10:00:00"
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Lägg till drop-in" })
    );

    await waitFor(() => expect(mocks.createReceptionBooking).toHaveBeenCalledWith({
      customerRecordId: "customer-1",
      serviceId: "service-1",
      employeeId: "employee-1",
      startTime: "2026-07-25T10:00:00",
      source: "WalkIn",
    }));
    expect(onCreated).toHaveBeenCalledWith(
      expect.objectContaining({ id: "booking-1", source: "WalkIn" })
    );
  });
});
