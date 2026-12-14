import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useServices", () => ({
  useServices: () => ({ services: [], error: null, loading: true }),
}));
vi.mock("@/components/layout/adaptive-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

import TimeSlotSelector from "@/components/booking/TimeSlotSelector";
import ServicesPage from "./ServicesPage";

describe("customer-facing loading semantics", () => {
  it("announces the treatment catalogue while keeping skeletons decorative", () => {
    render(
      <MemoryRouter>
        <ServicesPage />
      </MemoryRouter>
    );

    const status = screen.getByRole("status", { name: "Laddar behandlingar" });
    expect(status).toHaveTextContent("Laddar behandlingar.");
    expect(status.querySelector("[aria-hidden='true'] .skeleton")).toBeInTheDocument();
  });

  it("exposes a visible loading message for available times and hides the spinner", () => {
    render(
      <TimeSlotSelector
        loading
        selectedService
        selectedDate
        availableSlots={[]}
        selectedSlot={null}
        onSlotSelect={vi.fn()}
        formatTimeSlot={() => "10:00"}
        title="Välj tid"
        subtitle="Lediga tider"
      />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Laddar lediga tider.");
    expect(status.querySelector(".loading-spinner")).toHaveAttribute("aria-hidden", "true");
  });
});
