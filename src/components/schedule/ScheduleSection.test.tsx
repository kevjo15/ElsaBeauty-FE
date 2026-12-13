import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ScheduleSection from "./ScheduleSection";

vi.mock("./WeeklyScheduleEditor", () => ({ default: () => <div>Veckoinnehåll</div> }));
vi.mock("./ScheduleEditor", () => ({ default: () => <div>Mallinnehåll</div> }));
vi.mock("./EligibilityEditor", () => ({ default: () => <div>Tjänsteinnehåll</div> }));
vi.mock("./AbsenceEditor", () => ({ default: () => <div>Frånvaroinnehåll</div> }));

describe("ScheduleSection", () => {
  it("supports arrow-key tab navigation and hides eligibility without service context", async () => {
    const user = userEvent.setup();
    render(<ScheduleSection employeeId="employee-1" />);

    // Fliken heter "Arbetstid" sedan veckorutnätet ersattes av månadskalendern.
    const weekTab = screen.getByRole("tab", { name: "Arbetstid" });
    weekTab.focus();
    await user.keyboard("{ArrowRight}");

    expect(screen.getByRole("tab", { name: "Veckomall" })).toHaveFocus();
    expect(screen.getByText("Mallinnehåll")).toBeVisible();
    expect(screen.queryByRole("tab", { name: "Tjänster" })).not.toBeInTheDocument();
  });

  it("shows the eligibility tab when organization services are supplied", () => {
    render(
      <ScheduleSection
        employeeId="employee-1"
        services={[
          {
            id: "service-1",
            name: "Tjänst",
            description: "",
            duration: "00:30:00",
            price: 100,
            imageUrl: "",
          },
        ]}
      />
    );

    expect(screen.getByRole("tab", { name: "Tjänster" })).toBeVisible();
  });
});
