import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EligibilityEditor from "./EligibilityEditor";
import {
  getEmployeeEligibility,
  grantEmployeeService,
  revokeEmployeeService,
} from "@/services/api/eligibilityAPI";

vi.mock("@/services/api/eligibilityAPI", () => ({
  getEmployeeEligibility: vi.fn(),
  grantEmployeeService: vi.fn(),
  revokeEmployeeService: vi.fn(),
}));

const services = [
  {
    id: "service-1",
    name: "Ansiktsbehandling",
    description: "",
    duration: "00:30:00",
    price: 500,
    imageUrl: "",
  },
];

describe("EligibilityEditor", () => {
  beforeEach(() => {
    vi.mocked(getEmployeeEligibility).mockResolvedValue([]);
    vi.mocked(grantEmployeeService).mockResolvedValue();
    vi.mocked(revokeEmployeeService).mockResolvedValue();
  });

  it("loads eligibility and grants a service through the verified contract", async () => {
    const user = userEvent.setup();
    render(<EligibilityEditor employeeId="employee-1" services={services} />);

    const checkbox = await screen.findByRole("checkbox", { name: /Ansiktsbehandling/i });
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);

    await waitFor(() =>
      expect(grantEmployeeService).toHaveBeenCalledWith("employee-1", "service-1")
    );
    expect(checkbox).toBeChecked();
  });

  it("rolls the optimistic state back when the backend rejects the mutation", async () => {
    const user = userEvent.setup();
    vi.mocked(grantEmployeeService).mockRejectedValue(new Error("denied"));
    render(<EligibilityEditor employeeId="employee-1" services={services} />);

    const checkbox = await screen.findByRole("checkbox", { name: /Ansiktsbehandling/i });
    await user.click(checkbox);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kunde inte uppdatera tjänstebehörigheten"
    );
    expect(checkbox).not.toBeChecked();
  });
});
