import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getReceptionDay: vi.fn(),
  setReceptionWorkflowStatus: vi.fn(),
}));

vi.mock("@/services/api/bookingAPI", () => ({
  getReceptionDay: api.getReceptionDay,
  setReceptionWorkflowStatus: api.setReceptionWorkflowStatus,
}));

import TodayVisits from "./TodayVisits";

const visit = (
  id: string,
  employeeId: string,
  customer: string,
  employee: string,
  status = "Active"
) => ({
  id,
  employeeId,
  serviceId: "service-1",
  serviceName: "Ansiktsbehandling",
  startTime: "2026-08-20T10:00:00",
  endTime: "2026-08-20T11:00:00",
  status,
  customerName: customer,
  employeeName: employee,
});

describe("dagens besök i medarbetarens översikt", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getReceptionDay.mockResolvedValue([
      visit("b1", "emma", "Anna Andersson", "Emma Ek"),
      visit("b2", "johan", "Bea Berg", "Johan Jonsson"),
    ]);
    api.setReceptionWorkflowStatus.mockImplementation((id: string, status: string) =>
      Promise.resolve({ ...visit(id, "emma", "Anna Andersson", "Emma Ek", status) })
    );
  });

  /**
   * Kärnan: hela salongens dag visas, men det måste gå att se på en sekund
   * vilka besök som är ens egna. Skillnaden får inte vara enbart en färg —
   * den finns inte för den som lyssnar på sidan.
   */
  it("says in words which visits are the reader's own and who owns the rest", async () => {
    render(<TodayVisits currentUserId="emma" />);

    await screen.findAllByRole("listitem");
    const rows = screen.getAllByRole("listitem");
    const mineRow = rows.find((row) => row.textContent?.includes("Anna Andersson"));
    const theirs = rows.find((row) => row.textContent?.includes("Bea Berg"));

    expect(within(mineRow as HTMLElement).getByText(/Din kund/)).toBeInTheDocument();
    expect(within(theirs as HTMLElement).getByText(/Johan Jonsson/)).toBeInTheDocument();
    expect(within(theirs as HTMLElement).queryByText(/Din kund/)).not.toBeInTheDocument();
    // Betalstatusen följde med från receptionssidan: den som checkar ut måste
    // se om besöket är betalt online eller ska betalas här.
    expect(
      within(mineRow as HTMLElement).getByText("Betalning på plats")
    ).toBeInTheDocument();
  });

  /**
   * Kunden som kliver in möts av den som är ledig, inte nödvändigtvis av sin
   * egen behandlare — hon är ofta mitt i en behandling.
   */
  it("lets the reader check in a colleague's customer", async () => {
    const user = userEvent.setup();
    render(<TodayVisits currentUserId="emma" />);

    await screen.findAllByRole("listitem");
    const theirs = screen
      .getAllByRole("listitem")
      .find((row) => row.textContent?.includes("Bea Berg"));
    await user.click(
      within(theirs as HTMLElement).getByRole("button", { name: /Markera anlänt/ })
    );

    await waitFor(() =>
      expect(api.setReceptionWorkflowStatus).toHaveBeenCalledWith("b2", "Arrived")
    );
  });

  it("can narrow the list to the reader's own visits", async () => {
    const user = userEvent.setup();
    render(<TodayVisits currentUserId="emma" />);

    await screen.findAllByRole("listitem");
    await user.click(screen.getByRole("checkbox", { name: /Visa bara mina/ }));

    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toContain("Anna Andersson");
  });
});
