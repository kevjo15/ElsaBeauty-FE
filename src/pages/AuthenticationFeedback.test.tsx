import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({
  login: vi.fn(),
  confirmEmail: vi.fn(),
  registerUser: vi.fn(),
  requestPasswordReset: vi.fn(),
  resendConfirmation: vi.fn(),
  resetPassword: vi.fn(),
}));

vi.mock("@/services/api/authContext", () => ({
  useAuth: () => ({ login: authMocks.login }),
}));
vi.mock("@/services/api/authService", () => ({
  confirmEmail: authMocks.confirmEmail,
  registerUser: authMocks.registerUser,
  requestPasswordReset: authMocks.requestPasswordReset,
  resendConfirmation: authMocks.resendConfirmation,
  resetPassword: authMocks.resetPassword,
}));
vi.mock("@/components/layout/auth-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/GoogleSignInButton", () => ({ default: () => null }));

import { LoginForm } from "@/components/login-form";
import RegisterPage from "./RegisterPage";
import ForgotPasswordPage from "./ForgotPasswordPage";
import ResetPasswordPage from "./ResetPasswordPage";
import ConfirmEmailPage from "./ConfirmEmailPage";

const renderInRouter = (element: React.ReactNode, entry = "/") =>
  render(<MemoryRouter initialEntries={[entry]}>{element}</MemoryRouter>);

describe("authentication feedback semantics", () => {
  beforeEach(() => {
    Object.values(authMocks).forEach((mock) => mock.mockReset());
  });

  it("announces login failure and keeps resend failure in the form", async () => {
    const user = userEvent.setup();
    authMocks.login.mockRejectedValue(new Error("E-postadressen är inte bekräftad"));
    authMocks.resendConfirmation.mockRejectedValue(new Error("mail unavailable"));
    renderInRouter(<LoginForm />);

    const email = screen.getByRole("textbox", { name: "E-post" });
    const password = screen.getByLabelText("Lösenord");
    await user.type(email, "customer@example.com");
    await user.type(password, "Password123!");
    await user.click(screen.getByRole("button", { name: "Logga in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("inte bekräftad");
    expect(email).toHaveAttribute("aria-describedby", "login-error");
    expect(password).toHaveAttribute("aria-describedby", "login-error");

    await user.click(screen.getByRole("button", { name: "Skicka nytt bekräftelsemejl" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kunde inte skicka mejlet. Försök igen.",
    );
  });

  it("associates registration validation messages with invalid fields", async () => {
    const user = userEvent.setup();
    renderInRouter(<RegisterPage />);

    await user.click(screen.getByRole("button", { name: "Skapa konto" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Kontrollera de markerade fälten");
    const firstName = screen.getByRole("textbox", { name: "Förnamn" });
    expect(firstName).toHaveAttribute("aria-invalid", "true");
    expect(firstName).toHaveAccessibleDescription("Förnamnet måste vara minst 2 tecken.");
    expect(authMocks.registerUser).not.toHaveBeenCalled();
  });

  it("exposes password-request busy state and the enumeration-safe result", async () => {
    const user = userEvent.setup();
    let finishRequest: (() => void) | undefined;
    authMocks.requestPasswordReset.mockReturnValue(
      new Promise<void>((resolve) => {
        finishRequest = resolve;
      }),
    );
    renderInRouter(<ForgotPasswordPage />);

    const email = screen.getByRole("textbox", { name: "E-post" });
    await user.type(email, "person@example.com");
    await user.click(screen.getByRole("button", { name: "Skicka återställningslänk" }));

    expect(screen.getByRole("button", { name: "Skickar återställningslänk..." })).toBeDisabled();
    expect(email).toBeDisabled();

    await act(async () => finishRequest?.());
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Om person@example.com finns hos oss",
    );
  });

  it("associates reset-password validation with its input", async () => {
    const user = userEvent.setup();
    renderInRouter(
      <ResetPasswordPage />,
      "/reset-password?email=person%40example.com&token=token-1",
    );

    await user.click(screen.getByRole("button", { name: "Uppdatera lösenord" }));

    await waitFor(() =>
      expect(screen.getByLabelText("Nytt lösenord")).toHaveAttribute("aria-invalid", "true"),
    );
    expect(screen.getByLabelText("Nytt lösenord")).toHaveAccessibleDescription(
      "Lösenordet måste vara minst 8 tecken.",
    );
    expect(authMocks.resetPassword).not.toHaveBeenCalled();
  });

  it("announces email-confirmation success without placing recovery links in the live region", async () => {
    let finishConfirmation: (() => void) | undefined;
    authMocks.confirmEmail.mockReturnValue(
      new Promise<void>((resolve) => {
        finishConfirmation = resolve;
      }),
    );
    renderInRouter(
      <ConfirmEmailPage />,
      "/confirm-email?userId=user-1&token=token-1",
    );

    expect(screen.getByRole("status")).toHaveTextContent("Bekräftar din e-postadress");
    await act(async () => finishConfirmation?.());

    const success = await screen.findByRole("status");
    expect(success).toHaveTextContent("E-postadressen är bekräftad");
    expect(within(success).queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Logga in" })).toHaveAttribute("href", "/login");
  });
});
