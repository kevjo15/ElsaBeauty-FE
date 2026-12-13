import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ useAuth: vi.fn(), useBrand: vi.fn() }));

vi.mock("@/services/api/authContext", () => ({ useAuth: mocks.useAuth }));
vi.mock("@/contexts/BrandContext", () => ({ useBrand: mocks.useBrand }));
vi.mock("@/components/layout/public-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

import HomePage from "./HomePage";

describe("finding the way to book", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useBrand.mockReturnValue({
      profile: {
        name: "Elsa Beauty",
        slug: "elsa-beauty",
        logoUrl: null,
        primaryColor: "#8E3F58",
        accentColor: "#C25E76",
        contactEmail: null,
        contactPhone: null,
        locations: [],
      },
      reload: vi.fn(),
    });
  });

  /**
   * ADR 0022 flyttade bokningen före inloggningen. En utloggad besökare fick
   * ändå "Kom igång" mot registreringen, så enda vägen in i bokningen gick via
   * en behandlings detaljsida — vilket gömde produktens huvudsyfte.
   */
  it("offers booking as the first action to a visitor who is not logged in", () => {
    mocks.useAuth.mockReturnValue({ isAuthenticated: false });

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: /Boka tid/ })).toHaveAttribute(
      "href",
      "/bookings"
    );
  });

  it("offers booking as the first action to a signed-in customer too", () => {
    mocks.useAuth.mockReturnValue({ isAuthenticated: true });

    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: /Boka tid/ })).toHaveAttribute(
      "href",
      "/bookings"
    );
  });
});
