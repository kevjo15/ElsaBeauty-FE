import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EmployeeDashboard from "./EmployeeDashboard";

const getMyAssignedBookings = vi.fn();
const getAllServices = vi.fn();
const navigate = vi.fn();

vi.mock("@/components/layout/main-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/schedule/ScheduleSection", () => ({ default: () => null }));
vi.mock("@/hooks/useUnreadCount", () => ({ useUnreadCount: () => 0 }));
vi.mock("@/services/api/authContext", () => ({
  useAuth: () => ({
    user: { id: "employee-1", role: "Employee", email: "employee@example.com" },
  }),
}));
vi.mock("@/services/api/bookingAPI", () => ({
  getMyAssignedBookings: (...args: unknown[]) => getMyAssignedBookings(...args),
  // Översikten visar hela salongens dag med incheckning sedan
  // receptionssidan togs bort.
  getReceptionDay: () => Promise.resolve([]),
  setReceptionWorkflowStatus: () => Promise.resolve({}),
}));
vi.mock("@/services/api/serviceAPI", () => ({
  getAllServices: (...args: unknown[]) => getAllServices(...args),
}));
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));

const bookings = [
  {
    id: "booking-today",
    userId: "customer-1",
    serviceId: "service-1",
    startTime: "2026-07-21T10:00:00",
    endTime: "2026-07-21T11:00:00",
    customerName: "Anna Andersson",
    employeeId: "employee-1",
    conversationId: "conversation-1",
  },
  {
    id: "booking-thursday",
    userId: "customer-2",
    serviceId: "service-1",
    startTime: "2026-07-23T14:00:00",
    endTime: "2026-07-23T14:30:00",
    customerName: "Bea Berg",
    employeeId: "employee-1",
  },
];

describe("EmployeeDashboard operational calendar", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-07-21T08:00:00"));
    getMyAssignedBookings.mockReset().mockResolvedValue(bookings);
    getAllServices.mockReset().mockResolvedValue([
      {
        id: "service-1",
        name: "Ansiktsbehandling",
        description: "Beskrivning",
        duration: "01:00:00",
        price: 1200,
        imageUrl: "",
      },
    ]);
    navigate.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("prioritizes the next customer and today's agenda on the overview", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<EmployeeDashboard section="overview" />);

    const nextCustomer = await screen.findByRole("heading", { name: "Nästa kund" });
    const nextCard = nextCustomer.closest(".card");
    expect(nextCard).not.toBeNull();
    expect(await within(nextCard as HTMLElement).findByText("Anna Andersson")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Dagens besök" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Öppna veckokalendern" }));
    expect(navigate).toHaveBeenCalledWith("/employee/bookings");
  });

  it("positions visits on a real time axis and keeps detail navigation explicit", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<EmployeeDashboard section="bookings" />);

    expect(await screen.findByRole("heading", { name: "Arbetskalender" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vecka" })).toHaveAttribute("aria-pressed", "true");

    // Besöken kommer från en egen laddning än rubriken, så de måste inväntas.
    const timedVisit = await screen.findByRole("button", {
      name: /10:00 Ansiktsbehandling, Anna Andersson, Bokad/i,
    });
    expect(timedVisit).toHaveStyle({ top: "128px", height: "64px" });
    await user.click(timedVisit);
    expect(screen.getByRole("heading", { name: "Detaljer" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Nästa" }));
    await waitFor(() => expect(getMyAssignedBookings).toHaveBeenCalledTimes(2));
    const [nextStart] = getMyAssignedBookings.mock.calls[1];
    expect(nextStart).toEqual(new Date("2026-07-27T00:00:00"));
  });

  it("uses month as an overview and opens the selected date in day view", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<EmployeeDashboard section="bookings" />);

    await screen.findByRole("heading", { name: "Arbetskalender" });
    await user.click(screen.getByRole("button", { name: "Månad" }));
    await waitFor(() => expect(getMyAssignedBookings).toHaveBeenCalledTimes(2));

    expect(screen.getByText("juli 2026")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "23 juli, 1 besök" }));

    expect(screen.getByRole("button", { name: "Dag" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("torsdag 23 juli 2026")).toBeInTheDocument();
  });
});
