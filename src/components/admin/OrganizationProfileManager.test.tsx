import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  getOrganizationProfile: vi.fn(),
  updateOrganizationProfile: vi.fn(),
  uploadOrganizationLogo: vi.fn(),
}));

vi.mock("@/services/api/organizationAdministrationAPI", () => apiMocks);
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import OrganizationProfileManager from "./OrganizationProfileManager";

const profile = {
  name: "Elsa Beauty",
  slug: "elsa-beauty",
  logoUrl: null,
  primaryColor: "#8E3F58",
  accentColor: "#C25E76",
  contactEmail: null,
  contactPhone: null,
};

describe("OrganizationProfileManager", () => {
  beforeEach(() => {
    apiMocks.getOrganizationProfile.mockReset().mockResolvedValue(profile);
    apiMocks.updateOrganizationProfile.mockReset().mockImplementation((request) =>
      Promise.resolve({ ...profile, ...request })
    );
    apiMocks.uploadOrganizationLogo.mockReset().mockResolvedValue({
      ...profile,
      logoUrl: "https://example.test/logo",
    });
  });

  it("saves only supported customer-facing profile fields", async () => {
    const user = userEvent.setup();
    const onChanged = vi.fn();
    render(<OrganizationProfileManager onChanged={onChanged} />);

    const name = await screen.findByRole("textbox", { name: "Verksamhetens namn" });
    await user.clear(name);
    await user.type(name, "Elsa Beauty Stockholm");
    await user.type(screen.getByRole("textbox", { name: "E-post" }), "hej@example.test");
    await user.type(screen.getByRole("textbox", { name: "Telefon" }), "+468123456");
    await user.click(screen.getByRole("button", { name: "Spara verksamhetsprofil" }));

    // Ägarbeslut 2026-08-16: varumärkets färger ingår i den design studion
    // levererar och skickas inte längre. Loggan är däremot klinikens egen.
    await waitFor(() => expect(apiMocks.updateOrganizationProfile).toHaveBeenCalledWith({
      name: "Elsa Beauty Stockholm",
      contactEmail: "hej@example.test",
      contactPhone: "+468123456",
    }));
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("offers no way to change the brand colours", async () => {
    render(<OrganizationProfileManager />);
    await screen.findByRole("heading", { name: "Verksamhetsprofil" });

    expect(screen.queryByText("Primär färg")).not.toBeInTheDocument();
    expect(screen.queryByText("Accentfärg")).not.toBeInTheDocument();

    // Loggan ska fortfarande gå att byta.
    expect(screen.getByLabelText("Ladda upp logotyp")).toBeInTheDocument();
  });

  it("uploads logo bytes through the owned logo contract", async () => {
    const user = userEvent.setup();
    render(<OrganizationProfileManager />);
    await screen.findByRole("heading", { name: "Verksamhetsprofil" });

    const file = new File(["logo"], "logo.png", { type: "image/png" });
    await user.upload(screen.getByLabelText("Ladda upp logotyp"), file);

    await waitFor(() => expect(apiMocks.uploadOrganizationLogo).toHaveBeenCalledWith(file));
    expect(await screen.findByRole("img", { name: "Elsa Beauty logotyp" })).toBeVisible();
  });
});
