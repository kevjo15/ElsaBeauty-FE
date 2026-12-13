import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import EmployeeAssignmentList from "./EmployeeAssignmentList";

const booking = {
  id: "booking-1",
  userId: "customer-1",
  serviceId: "service-1",
  employeeId: undefined,
  startTime: "2026-08-10T10:00:00",
  endTime: "2026-08-10T11:00:00",
};
const employee = {
  id: "employee-1",
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.com",
};

describe("EmployeeAssignmentList", () => {
  it("exposes labelled mobile assignment controls with the existing callback", async () => {
    const onAssign = vi.fn();
    const user = userEvent.setup();
    render(
      <EmployeeAssignmentList
        bookings={[booking]}
        employees={[employee]}
        assigningId={null}
        serviceName={() => "Ansiktsbehandling"}
        formatTime={() => "10 aug 2026 10:00"}
        onAssign={onAssign}
      />
    );

    expect(screen.getByRole("heading", { name: "Ansiktsbehandling" })).toBeInTheDocument();
    const mobileSelect = screen.getAllByRole("combobox", { name: /Medarbetare/ })[0];
    await user.selectOptions(mobileSelect, "employee-1");
    expect(onAssign).toHaveBeenCalledWith("booking-1", "employee-1");
  });

  it("announces an active assignment", () => {
    render(
      <EmployeeAssignmentList
        bookings={[booking]}
        employees={[employee]}
        assigningId="booking-1"
        serviceName={() => "Ansiktsbehandling"}
        formatTime={() => "10 aug 2026 10:00"}
        onAssign={() => undefined}
      />
    );

    expect(screen.getAllByRole("status")[0]).toHaveTextContent("Tilldelar medarbetare...");
  });
});
