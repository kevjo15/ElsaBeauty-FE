import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getBusinessContext: vi.fn(),
  getBusinessLocations: vi.fn(),
  selectBusinessLocation: vi.fn(),
  auth: {
    user: { id: "admin-1" } as { id: string } | null,
    isLoading: false,
  },
}));

vi.mock("@/services/api/businessContextAPI", () => ({
  getBusinessContext: mocks.getBusinessContext,
  getBusinessLocations: mocks.getBusinessLocations,
  selectBusinessLocation: mocks.selectBusinessLocation,
}));
vi.mock("@/services/api/authContext", () => ({
  useAuth: () => mocks.auth,
}));

import { BusinessContextProvider, useBusinessContext } from "./BusinessContextContext";

const contextResponse = {
  tenant: { id: "tenant-1", name: "Tenant", slug: "tenant" },
  organization: { id: "organization-1", name: "Elsa Beauty", slug: "elsa-beauty" },
  location: {
    id: "location-1",
    name: "Stockholm",
    slug: "stockholm",
    timeZoneId: "Europe/Stockholm",
  },
  memberships: {
    tenantRole: "Owner",
    organizationRole: "Administrator",
    locationRole: "Manager",
  },
};

function Consumer() {
  const {
    businessContext,
    isLoading,
    error,
    availableLocations,
    switchLocationError,
    switchLocation,
    reload,
  } = useBusinessContext();
  return (
    <div>
      <span>{isLoading ? "loading" : "settled"}</span>
      <span>{businessContext?.organization.name ?? "no context"}</span>
      <span>{availableLocations.length} platser</span>
      {error && <span role="alert">{error}</span>}
      {switchLocationError && <span role="alert">{switchLocationError}</span>}
      <button type="button" onClick={reload}>Ladda om</button>
      <button type="button" onClick={() => void switchLocation("location-2")}>Byt plats</button>
    </div>
  );
}

describe("BusinessContextProvider", () => {
  beforeEach(() => {
    mocks.auth.user = { id: "admin-1" };
    mocks.auth.isLoading = false;
    mocks.getBusinessContext.mockReset();
    mocks.getBusinessLocations.mockReset();
    mocks.getBusinessLocations.mockResolvedValue([]);
    mocks.selectBusinessLocation.mockReset();
  });

  it("loads the context in memory after authentication and clears it on logout", async () => {
    mocks.getBusinessContext.mockResolvedValue(contextResponse);
    const view = render(
      <BusinessContextProvider><Consumer /></BusinessContextProvider>
    );

    expect(await screen.findByText("Elsa Beauty")).toBeVisible();

    mocks.auth.user = null;
    view.rerender(<BusinessContextProvider><Consumer /></BusinessContextProvider>);

    await waitFor(() => expect(screen.getByText("no context")).toBeVisible());
    expect(mocks.getBusinessContext).toHaveBeenCalledTimes(1);
  });

  it("keeps a failed read visible and retryable", async () => {
    const user = userEvent.setup();
    mocks.getBusinessContext
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(contextResponse);
    render(<BusinessContextProvider><Consumer /></BusinessContextProvider>);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kunde inte hämta aktiv organisation och plats."
    );
    await user.click(screen.getByRole("button", { name: "Ladda om" }));

    expect(await screen.findByText("Elsa Beauty")).toBeVisible();
    expect(mocks.getBusinessContext).toHaveBeenCalledTimes(2);
  });

  it("keeps the current context when switching fails", async () => {
    const user = userEvent.setup();
    mocks.getBusinessContext.mockResolvedValue(contextResponse);
    mocks.getBusinessLocations.mockResolvedValue([
      contextResponse.location,
      { ...contextResponse.location, id: "location-2", name: "Göteborg" },
    ]);
    mocks.selectBusinessLocation.mockRejectedValue(new Error("forbidden"));
    render(<BusinessContextProvider><Consumer /></BusinessContextProvider>);

    expect(await screen.findByText("2 platser")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Byt plats" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kunde inte byta aktiv plats. Försök igen."
    );
    expect(screen.getByText("Elsa Beauty")).toBeVisible();
  });
});
