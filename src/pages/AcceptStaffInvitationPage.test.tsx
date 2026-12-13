import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMocks = vi.hoisted(() => ({ acceptStaffInvitation: vi.fn() }));
vi.mock("@/services/api/authService", () => authMocks);

import AcceptStaffInvitationPage from "./AcceptStaffInvitationPage";

const renderPage = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/accept-staff-invitation" element={<AcceptStaffInvitationPage />} />
      <Route path="/login" element={<h1>Logga in</h1>} />
    </Routes>
  </MemoryRouter>
);

describe("AcceptStaffInvitationPage", () => {
  beforeEach(() => {
    authMocks.acceptStaffInvitation.mockReset().mockResolvedValue(undefined);
  });

  it("uses the emailed token once and never asks the administrator for a password", async () => {
    const user = userEvent.setup();
    renderPage("/accept-staff-invitation?userId=user-1&token=token-1");

    await user.type(screen.getByLabelText("Lösenord"), "StrongPass1!");
    await user.type(screen.getByLabelText("Bekräfta lösenord"), "StrongPass1!");
    await user.click(screen.getByRole("button", { name: "Aktivera konto" }));

    await waitFor(() => expect(authMocks.acceptStaffInvitation).toHaveBeenCalledWith({
      userId: "user-1",
      token: "token-1",
      password: "StrongPass1!",
      confirmPassword: "StrongPass1!",
    }));
    expect(await screen.findByRole("heading", { name: "Kontot är aktiverat" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Logga in" })).toHaveAttribute("href", "/login");
  });

  it("keeps an expired-token failure visible without exposing raw token data", async () => {
    authMocks.acceptStaffInvitation.mockRejectedValue(new Error(
      "Inbjudningslänken är ogiltig, har gått ut eller har redan använts. Kontakta salongens administratör."
    ));
    const user = userEvent.setup();
    renderPage("/accept-staff-invitation?userId=user-1&token=secret-token");

    await user.type(screen.getByLabelText("Lösenord"), "StrongPass1!");
    await user.type(screen.getByLabelText("Bekräfta lösenord"), "StrongPass1!");
    await user.click(screen.getByRole("button", { name: "Aktivera konto" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("ogiltig");
    expect(screen.queryByText("secret-token")).not.toBeInTheDocument();
  });

  it("rejects an incomplete link before making a request", () => {
    renderPage("/accept-staff-invitation");
    expect(screen.getByRole("heading", { name: "Inbjudningslänken är ofullständig" })).toBeInTheDocument();
    expect(authMocks.acceptStaffInvitation).not.toHaveBeenCalled();
  });
});
