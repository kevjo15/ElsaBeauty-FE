import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({ useAuth: vi.fn() }));

vi.mock("@/services/api/authContext", () => ({ useAuth: authMocks.useAuth }));

import ProtectedRoute from "./Protected-route";

const renderProtectedRoute = (customersOnly = false) =>
  render(
    <MemoryRouter initialEntries={["/private"]}>
      <Routes>
        <Route
          path="/private"
          element={
            <ProtectedRoute customersOnly={customersOnly}>
              <p>Skyddat innehåll</p>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<p>Logga in</p>} />
        <Route path="/employee" element={<p>Medarbetarens översikt</p>} />
        <Route path="/admin" element={<p>Administratörens översikt</p>} />
      </Routes>
    </MemoryRouter>
  );

describe("ProtectedRoute", () => {
  beforeEach(() => {
    authMocks.useAuth.mockReturnValue({ isAuthenticated: false, isLoading: false });
  });

  it("holds the route while session restoration is unresolved", () => {
    authMocks.useAuth.mockReturnValue({ isAuthenticated: false, isLoading: true });

    renderProtectedRoute();

    expect(screen.getByRole("status")).toHaveTextContent("Laddar...");
    expect(screen.getByRole("heading", { level: 1, name: "Laddar sidan" })).toBeInTheDocument();
    expect(screen.queryByText("Logga in")).not.toBeInTheDocument();
    expect(screen.queryByText("Skyddat innehåll")).not.toBeInTheDocument();
  });

  it("redirects an anonymous visitor to login", () => {
    renderProtectedRoute();

    expect(screen.getByText("Logga in")).toBeInTheDocument();
    expect(screen.queryByText("Skyddat innehåll")).not.toBeInTheDocument();
  });

  it("renders the requested content for an authenticated user", () => {
    authMocks.useAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });

    renderProtectedRoute();

    expect(screen.getByText("Skyddat innehåll")).toBeInTheDocument();
  });

  /**
   * Rutterna kontrollerade tidigare bara att någon var inloggad. En behandlare
   * kunde därför öppna kundflödet och boka en tid åt sig själv — och välja sig
   * själv som behandlare. Personal bokar åt kunder, inte åt sig själva.
   */
  it("sends staff to their own overview instead of the customer view", () => {
    authMocks.useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      user: { role: "Employee" },
    });

    renderProtectedRoute(true);

    expect(screen.getByText("Medarbetarens översikt")).toBeInTheDocument();
    expect(screen.queryByText("Skyddat innehåll")).not.toBeInTheDocument();
  });

  it("sends administrators to the administration overview", () => {
    authMocks.useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      user: { role: "Admin" },
    });

    renderProtectedRoute(true);

    expect(screen.getByText("Administratörens översikt")).toBeInTheDocument();
  });

  it("lets a customer through to the customer view", () => {
    authMocks.useAuth.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      user: { role: "Customer" },
    });

    renderProtectedRoute(true);

    expect(screen.getByText("Skyddat innehåll")).toBeInTheDocument();
  });
});
