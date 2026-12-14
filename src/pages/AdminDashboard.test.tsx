import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminDashboard from "./AdminDashboard";

const getAllBookings = vi.fn();
const getEmployees = vi.fn();
const getAllServices = vi.fn();
const assignEmployee = vi.fn();
const getEmployeeEligibility = vi.fn();

vi.mock("@/components/layout/main-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/admin/BookingsReport", () => ({ default: () => null }));
vi.mock("@/components/admin/ServicesManager", () => ({ default: () => null }));
vi.mock("@/components/schedule/ScheduleSection", () => ({ default: () => null }));
vi.mock("@/components/BookingChat", () => ({ default: () => null }));
vi.mock("@/hooks/useUnreadCount", () => ({ useUnreadCount: () => 0 }));
vi.mock("@/services/api/authContext", () => ({
  useAuth: () => ({
    user: { id: "admin-1", role: "Admin", email: "admin@example.com" },
  }),
}));
vi.mock("@/contexts/BusinessContextContext", () => ({
  useBusinessContext: () => ({
    businessContext: {
      organization: { name: "Elsa Beauty" },
      location: { name: "Stockholm" },
    },
  }),
}));
vi.mock("@/services/api/bookingAPI", () => ({
  getAllBookings: (...args: unknown[]) => getAllBookings(...args),
  getMyAssignedBookings: vi.fn().mockResolvedValue([]),
  assignEmployee: (...args: unknown[]) => assignEmployee(...args),
  // Översikten visar dagens besök med incheckning sedan receptionssidan
  // togs bort.
  getReceptionDay: vi.fn().mockResolvedValue([]),
  setReceptionWorkflowStatus: vi.fn(),
}));
vi.mock("@/services/api/userAPI", () => ({
  getEmployees: (...args: unknown[]) => getEmployees(...args),
}));
vi.mock("@/services/api/serviceAPI", () => ({
  getAllServices: (...args: unknown[]) => getAllServices(...args),
}));
vi.mock("@/services/api/paymentAPI", () => ({ markBookingNoShow: vi.fn() }));
vi.mock("@/services/api/eligibilityAPI", () => ({
  getEmployeeEligibility: (...args: unknown[]) => getEmployeeEligibility(...args),
}));

const booking = {
  id: "booking-1",
  userId: "customer-1",
  serviceId: "service-1",
  startTime: "2099-08-10T10:00:00",
  endTime: "2099-08-10T11:00:00",
  customerName: "Kund Exempel",
  employeeId: "employee-1",
};

describe("AdminDashboard booking details", () => {
  beforeEach(() => {
    getAllBookings.mockReset().mockResolvedValue([booking]);
    getEmployees.mockReset().mockResolvedValue([
      { id: "employee-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" },
      { id: "employee-2", firstName: "Grace", lastName: "Hopper", email: "grace@example.com" },
    ]);
    getAllServices.mockReset().mockResolvedValue([
      {
        id: "service-1",
        name: "Avancerad ansiktsbehandling",
        description: "Beskrivning",
        duration: "01:00:00",
        price: 1200,
        imageUrl: "",
      },
    ]);
    assignEmployee.mockReset();
    getEmployeeEligibility.mockReset().mockResolvedValue(["service-1"]);
  });

  it("opens details from an explicit action and returns focus when closed", async () => {
    const user = userEvent.setup();
    render(<AdminDashboard section="bookings" />);

    const detailButtons = await screen.findAllByRole("button", {
      name: "Visa detaljer för Kund Exempel",
    });
    const mobileDetailButton = detailButtons[0];
    await user.click(mobileDetailButton);

    const dialog = screen.getByRole("dialog", { name: "Bokningsdetaljer" });
    expect(within(dialog).getByRole("combobox", { name: "Medarbetare" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Stäng" })).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Ej tilldelade" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Med chat" })).not.toBeInTheDocument();

    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    await waitFor(() => expect(mobileDetailButton).toHaveFocus());
  });

  it("announces assignment failure and keeps the current booking state", async () => {
    const user = userEvent.setup();
    assignEmployee.mockRejectedValueOnce(new Error("unavailable"));
    render(<AdminDashboard section="bookings" />);

    const assignmentSelect = await screen.findByRole("combobox", {
      name: "Medarbetare för Avancerad ansiktsbehandling",
    });
    await user.selectOptions(assignmentSelect, "employee-2");
    const confirmDialog = await screen.findByRole("dialog", {
      name: "Bekräfta tilldelning",
    });
    await user.click(within(confirmDialog).getByRole("button", { name: "Bekräfta" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kunde inte tilldela medarbetaren. Försök igen."
    );
    expect(assignmentSelect).toHaveValue("employee-1");
  });
});
