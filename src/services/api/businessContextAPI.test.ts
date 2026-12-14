import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./apiService";
import {
  getBusinessContext,
  getBusinessLocations,
  selectBusinessLocation,
} from "./businessContextAPI";

vi.mock("./apiService", () => ({
  api: { get: vi.fn(), put: vi.fn() },
}));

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

describe("business-context API contract", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.put).mockReset();
  });

  it("loads the server-issued context without a client scope selector", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: contextResponse });

    await expect(getBusinessContext()).resolves.toEqual(contextResponse);
    expect(api.get).toHaveBeenCalledWith("/api/me/business-context");
  });

  it("rejects malformed context instead of inventing Elsa scope", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });

    await expect(getBusinessContext()).rejects.toThrow("Invalid business-context response");
  });

  it("loads only well-shaped selectable locations", async () => {
    const locations = [
      { id: "location-1", name: "Stockholm", slug: "stockholm", timeZoneId: "Europe/Stockholm" },
      { id: "location-2", name: "Göteborg", slug: "goteborg", timeZoneId: "Europe/Stockholm" },
    ];
    vi.mocked(api.get).mockResolvedValue({ data: locations });

    await expect(getBusinessLocations()).resolves.toEqual(locations);
    expect(api.get).toHaveBeenCalledWith("/api/me/business-context/locations");
  });

  it("rejects a malformed selectable-location list", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: [{ id: "location-1", name: "Stockholm", slug: "stockholm" }],
    });

    await expect(getBusinessLocations()).rejects.toThrow(
      "Invalid business-location response"
    );
  });

  it("requests a location target without supplying tenant or organization scope", async () => {
    vi.mocked(api.put).mockResolvedValue({ data: undefined });

    await selectBusinessLocation("location-2");

    expect(api.put).toHaveBeenCalledWith("/api/me/business-context/location", {
      locationId: "location-2",
    });
  });
});
