import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ScheduleEditor from "./ScheduleEditor";
import { getEmployeeSchedule, setEmployeeSchedule } from "@/services/api/scheduleAPI";

vi.mock("@/services/api/scheduleAPI", () => ({
  getEmployeeSchedule: vi.fn(),
  setEmployeeSchedule: vi.fn(),
}));

describe("ScheduleEditor", () => {
  beforeEach(() => {
    vi.mocked(getEmployeeSchedule).mockResolvedValue([
      {
        dayOfWeek: 1,
        startTime: "09:00:00",
        endTime: "17:00:00",
        breakStart: "12:00:00",
        breakEnd: "13:00:00",
      },
    ]);
    vi.mocked(setEmployeeSchedule).mockResolvedValue();
  });

  it("round-trips optional break values in the backend TimeSpan format", async () => {
    const user = userEvent.setup();
    render(<ScheduleEditor employeeId="employee-1" />);
    await screen.findByRole("checkbox", { name: /Måndag/i });

    expect(screen.getByLabelText("Rast från")).toHaveValue("12:00");
    expect(screen.getByLabelText("Rast till")).toHaveValue("13:00");
    await user.click(screen.getByRole("button", { name: "Spara mall" }));

    await waitFor(() =>
      expect(setEmployeeSchedule).toHaveBeenCalledWith("employee-1", [
        {
          dayOfWeek: 1,
          startTime: "09:00:00",
          endTime: "17:00:00",
          breakStart: "12:00:00",
          breakEnd: "13:00:00",
        },
      ])
    );
  });
});
