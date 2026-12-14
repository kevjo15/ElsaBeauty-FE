import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const headingMocks = vi.hoisted(() => ({
  confirmEmail: vi.fn(),
  getBookingById: vi.fn(),
  useServices: vi.fn(),
}));

vi.mock("@/components/layout/auth-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/layout/main-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/layout/adaptive-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/GoogleSignInButton", () => ({ default: () => null }));
vi.mock("@/services/api/authContext", () => ({
  useAuth: () => ({ login: vi.fn(), user: { id: "customer-1" } }),
}));
vi.mock("@/services/api/authService", () => ({
  confirmEmail: headingMocks.confirmEmail,
  registerUser: vi.fn(),
  requestPasswordReset: vi.fn(),
  resendConfirmation: vi.fn(),
  resetPassword: vi.fn(),
}));
vi.mock("@/services/api", () => ({ getBookingById: headingMocks.getBookingById }));
vi.mock("@/hooks/useServices", () => ({
  useServices: headingMocks.useServices,
}));

import LoginPage from "./LoginPage";
import RegisterPage from "./RegisterPage";
import ForgotPasswordPage from "./ForgotPasswordPage";
import ResetPasswordPage from "./ResetPasswordPage";
import ConfirmEmailPage from "./ConfirmEmailPage";
import BookingConfirmationPage from "./BookingConfirmationPage";
import ServiceDetailsPage from "./ServiceDetailsPage";

const renderRoute = (path: string, element: React.ReactNode) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="*" element={element} />
      </Routes>
    </MemoryRouter>,
  );

const expectSinglePageHeading = (name: string) => {
  expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  expect(screen.getByRole("heading", { level: 1, name })).toBeInTheDocument();
};

describe("standalone route heading hierarchy", () => {
  beforeEach(() => {
    headingMocks.confirmEmail.mockReset();
    headingMocks.getBookingById.mockReset();
    headingMocks.useServices.mockReset();
    headingMocks.useServices.mockReturnValue({ services: [], loading: false, error: null });
  });

  it.each([
    ["login", "/login", <LoginPage />, "Logga in"],
    ["registration", "/register", <RegisterPage />, "Skapa konto"],
    ["forgotten password", "/forgot-password", <ForgotPasswordPage />, "Glömt lösenordet?"],
    ["invalid reset link", "/reset-password", <ResetPasswordPage />, "Länken är ofullständig"],
  ])("gives the %s route one level-one heading", (_label, path, page, heading) => {
    renderRoute(path, page);
    expectSinglePageHeading(heading);
  });

  it("gives the email-confirmation error state one level-one heading", async () => {
    renderRoute("/confirm-email", <ConfirmEmailPage />);

    expectSinglePageHeading("Det gick inte att bekräfta");
  });

  it("gives booking-confirmation loading one level-one heading and status", () => {
    headingMocks.getBookingById.mockReturnValue(new Promise(() => undefined));
    render(
      <MemoryRouter initialEntries={["/booking-confirmation/booking-1"]}>
        <Routes>
          <Route
            path="/booking-confirmation/:bookingId"
            element={<BookingConfirmationPage />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expectSinglePageHeading("Bokningsbekräftelse");
    expect(screen.getByRole("status")).toHaveTextContent("Laddar bokningsdetaljer...");
  });

  it("gives an authoritative missing service a heading instead of a permanent skeleton", () => {
    render(
      <MemoryRouter initialEntries={["/service/missing"]}>
        <Routes>
          <Route path="/service/:id" element={<ServiceDetailsPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expectSinglePageHeading("Behandling kunde inte hittas");
    expect(screen.getByText("Kontrollera länken eller gå tillbaka till behandlingarna.")).toBeVisible();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("keeps service loading distinct from an authoritative missing service", () => {
    headingMocks.useServices.mockReturnValue({ services: [], loading: true, error: null });
    render(
      <MemoryRouter initialEntries={["/service/service-1"]}>
        <Routes>
          <Route path="/service/:id" element={<ServiceDetailsPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expectSinglePageHeading("Behandling");
    expect(screen.getByRole("status")).toHaveTextContent("Laddar behandling...");
  });
});
