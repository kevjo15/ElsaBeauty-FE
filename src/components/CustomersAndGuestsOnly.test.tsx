import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({ useAuth: vi.fn() }));

vi.mock("@/services/api/authContext", () => ({ useAuth: authMocks.useAuth }));

import CustomersAndGuestsOnly from "./CustomersAndGuestsOnly";

const renderGate = () =>
  render(
    <MemoryRouter initialEntries={["/bookings"]}>
      <Routes>
        <Route
          path="/bookings"
          element={
            <CustomersAndGuestsOnly>
              <p>Bokningsflödet</p>
            </CustomersAndGuestsOnly>
          }
        />
        <Route path="/employee" element={<p>Medarbetarens översikt</p>} />
        <Route path="/admin" element={<p>Administratörens översikt</p>} />
      </Routes>
    </MemoryRouter>
  );

/**
 * Bokningen ligger före inloggning (ADR 0022), så flödet kan inte skyddas med
 * inloggningskrav. Grinden finns för att personal annars kunde boka en tid åt
 * sig själv och välja sig själv som behandlare.
 */
describe("CustomersAndGuestsOnly", () => {
  beforeEach(() => {
    authMocks.useAuth.mockReset();
  });

  it("lets an anonymous guest book", () => {
    authMocks.useAuth.mockReturnValue({ isLoading: false, user: null });

    renderGate();

    expect(screen.getByText("Bokningsflödet")).toBeInTheDocument();
  });

  it("lets a signed-in customer book", () => {
    authMocks.useAuth.mockReturnValue({
      isLoading: false,
      user: { role: "Customer" },
    });

    renderGate();

    expect(screen.getByText("Bokningsflödet")).toBeInTheDocument();
  });

  it("keeps an employee out of the customer booking flow", () => {
    authMocks.useAuth.mockReturnValue({
      isLoading: false,
      user: { role: "Employee" },
    });

    renderGate();

    expect(screen.getByText("Medarbetarens översikt")).toBeInTheDocument();
    expect(screen.queryByText("Bokningsflödet")).not.toBeInTheDocument();
  });

  it("keeps an administrator out of the customer booking flow", () => {
    authMocks.useAuth.mockReturnValue({
      isLoading: false,
      user: { role: "Admin" },
    });

    renderGate();

    expect(screen.getByText("Administratörens översikt")).toBeInTheDocument();
  });

  /**
   * Utan väntan hann en inloggad administratör se kundflödet under den första
   * renderingen, innan sessionen var upplöst.
   */
  it("shows nothing bookable while the session is still unresolved", () => {
    authMocks.useAuth.mockReturnValue({ isLoading: true, user: null });

    renderGate();

    expect(screen.queryByText("Bokningsflödet")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});
