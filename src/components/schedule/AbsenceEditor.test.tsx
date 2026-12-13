import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AbsenceEditor from "./AbsenceEditor";
import {
  getEmployeeAbsences,
  removeEmployeeAbsence,
  setEmployeeAbsence,
} from "@/services/api/absenceAPI";

vi.mock("@/services/api/absenceAPI", () => ({
  getEmployeeAbsences: vi.fn(),
  removeEmployeeAbsence: vi.fn(),
  setEmployeeAbsence: vi.fn(),
}));

describe("AbsenceEditor", () => {
  beforeEach(() => {
    vi.mocked(getEmployeeAbsences).mockResolvedValue([
      { id: "absence-1", from: "2026-08-10", to: "2026-08-12" },
    ]);
    vi.mocked(removeEmployeeAbsence).mockResolvedValue();
    vi.mocked(setEmployeeAbsence).mockResolvedValue();
  });

  it("requires an inline confirmation before removing absence", async () => {
    const user = userEvent.setup();
    render(<AbsenceEditor employeeId="employee-1" />);

    expect(await screen.findByText("10 aug. 2026 – 12 aug. 2026")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Ta bort" }));
    expect(removeEmployeeAbsence).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Bekräfta" }));
    await waitFor(() =>
      expect(removeEmployeeAbsence).toHaveBeenCalledWith("employee-1", "absence-1")
    );
    expect(screen.queryByText("10 aug. 2026 – 12 aug. 2026")).not.toBeInTheDocument();
  });

  it("validates reversed dates before calling the backend", async () => {
    const user = userEvent.setup();
    render(<AbsenceEditor employeeId="employee-1" />);
    await screen.findByText("10 aug. 2026 – 12 aug. 2026");

    const from = screen.getByLabelText("Första dag");
    const to = screen.getByLabelText("Sista dag");
    await user.clear(from);
    await user.type(from, "2026-09-10");
    await user.clear(to);
    await user.type(to, "2026-09-01");
    await user.click(screen.getByRole("button", { name: "Lägg till frånvaro" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Sista dagen");
    expect(setEmployeeAbsence).not.toHaveBeenCalled();
  });
});
