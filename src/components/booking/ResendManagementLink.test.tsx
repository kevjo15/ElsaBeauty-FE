import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ resendManagementLinks: vi.fn() }));

vi.mock("@/services/api/guestBookingAPI", () => ({
  resendManagementLinks: mocks.resendManagementLinks,
}));

import ResendManagementLink from "./ResendManagementLink";

describe("asking for the booking link again", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("sends the address and confirms without claiming a booking exists", async () => {
    const user = userEvent.setup();
    mocks.resendManagementLinks.mockResolvedValue(undefined);

    render(<ResendManagementLink />);
    await user.type(screen.getByLabelText("E-post"), "gast@example.se");
    await user.click(screen.getByRole("button", { name: "Skicka länken igen" }));

    expect(mocks.resendManagementLinks).toHaveBeenCalledWith("gast@example.se");

    // Servern avslöjar aldrig om adressen har en bokning, så gränssnittet får
    // inte heller påstå det. Bekräftelsen måste vara villkorad.
    const confirmation = await screen.findByRole("status");
    expect(confirmation).toHaveTextContent(/Om adressen har en kommande bokning/);
    expect(confirmation).not.toHaveTextContent(/Vi har skickat din bokning/);
  });

  it("keeps the form usable when the request fails", async () => {
    const user = userEvent.setup();
    mocks.resendManagementLinks.mockRejectedValue(new Error("network"));

    render(<ResendManagementLink />);
    await user.type(screen.getByLabelText("E-post"), "gast@example.se");
    await user.click(screen.getByRole("button", { name: "Skicka länken igen" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Försök igen/);
    expect(screen.getByRole("button", { name: "Skicka länken igen" })).toBeEnabled();
  });
});
