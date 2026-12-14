import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const profileMocks = vi.hoisted(() => ({
  deleteMyAccount: vi.fn(),
  logout: vi.fn(),
}));

vi.mock("@/components/layout/main-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/services/api/authContext", () => ({
  useAuth: () => ({
    user: {
      id: "customer-1",
      email: "customer@elsabeauty.se",
      firstName: "Karin",
      lastName: "Kund",
      phoneNumber: "+46700000000",
      role: "Customer",
    },
    refreshUser: vi.fn(),
    logout: profileMocks.logout,
  }),
}));
vi.mock("@/services/api/userAPI", () => ({
  updateMyProfile: vi.fn(),
  updateMyPassword: vi.fn(),
  uploadMyAvatar: vi.fn(),
  deleteMyAvatar: vi.fn(),
  deleteMyAccount: profileMocks.deleteMyAccount,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ProfilePage from "./ProfilePage";

describe("ProfilePage permanent account deletion", () => {
  beforeEach(() => {
    profileMocks.deleteMyAccount.mockReset().mockResolvedValue(undefined);
    profileMocks.logout.mockReset().mockResolvedValue(undefined);
  });

  it("requires the authenticated email before invoking permanent deletion", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole("button", { name: "Radera mitt konto" }));
    const emailInput = screen.getByRole("textbox", { name: "E-postadress" });
    const deleteButton = screen.getByRole("button", { name: "Radera permanent" });
    expect(emailInput).toHaveFocus();
    expect(deleteButton).toBeDisabled();

    await user.type(emailInput, "wrong@example.com");
    expect(deleteButton).toBeDisabled();
    await user.clear(emailInput);
    await user.type(emailInput, " CUSTOMER@ELSABEAUTY.SE ");
    expect(deleteButton).toBeEnabled();
    await user.click(deleteButton);

    await waitFor(() => expect(profileMocks.deleteMyAccount).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(profileMocks.logout).toHaveBeenCalledTimes(1));
  }, 10_000);
});
