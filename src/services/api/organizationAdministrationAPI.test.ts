import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./apiService";
import {
  createManagedLocation,
  getLocationReadiness,
  inviteOrganizationStaff,
  updateManagedLocation,
  updateOrganizationProfile,
} from "./organizationAdministrationAPI";
import { getPublicOrganizationProfile } from "./publicProfileAPI";

vi.mock("./apiService", () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

describe("organization administration API contract", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.post).mockReset();
    vi.mocked(api.put).mockReset();
  });

  it("submits only the target location and staff identity fields", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { emailSent: true } });
    const request = {
      locationId: "location-2",
      firstName: "Grace",
      lastName: "Hopper",
      email: "grace@example.test",
    };

    await expect(inviteOrganizationStaff(request)).resolves.toEqual({ emailSent: true });
    expect(api.post).toHaveBeenCalledWith(
      "/api/admin/organization/staff/invitations",
      request
    );
    expect(request).not.toHaveProperty("tenantId");
    expect(request).not.toHaveProperty("organizationId");
    expect(request).not.toHaveProperty("password");
  });

  it("loads readiness from the server-scoped location target", async () => {
    const readiness = {
      locationId: "location-2",
      locationName: "Göteborg",
      activeServiceCount: 7,
      assignedEmployeeCount: 1,
      eligibleEmployeeCount: 1,
      scheduledEmployeeCount: 1,
      bookableEmployeeCount: 1,
      isBookingReady: true,
      missingRequirements: [],
    };
    vi.mocked(api.get).mockResolvedValue({ data: readiness });

    await expect(getLocationReadiness("location-2")).resolves.toEqual(readiness);
    expect(api.get).toHaveBeenCalledWith(
      "/api/admin/organization/locations/location-2/readiness"
    );
  });

  it("creates and updates complete locations without browser-owned scope", async () => {
    const request = {
      name: "Malmö Studio",
      timeZoneId: "Europe/Stockholm",
      addressLine1: "Storgatan 2",
      addressLine2: null,
      postalCode: "211 22",
      city: "Malmö",
      countryCode: "SE",
      contactEmail: null,
      contactPhone: null,
      visitInstructions: null,
    };
    vi.mocked(api.post).mockResolvedValue({ data: { id: "location-3", ...request } });
    vi.mocked(api.put).mockResolvedValue({
      data: { id: "location-3", ...request, isPublic: true },
    });

    await createManagedLocation(request);
    await updateManagedLocation("location-3", { ...request, isPublic: true });

    expect(api.post).toHaveBeenCalledWith("/api/admin/organization/locations", request);
    expect(api.put).toHaveBeenCalledWith(
      "/api/admin/organization/locations/location-3",
      { ...request, isPublic: true }
    );
    expect(request).not.toHaveProperty("tenantId");
    expect(request).not.toHaveProperty("organizationId");
  });

  it("updates supported organization fields and loads the exact public profile", async () => {
    const update = {
      name: "Elsa Beauty",
      primaryColor: "#8E3F58",
      accentColor: "#C25E76",
      contactEmail: "hej@example.test",
      contactPhone: null,
    };
    vi.mocked(api.put).mockResolvedValue({ data: update });
    vi.mocked(api.get).mockResolvedValue({ data: { ...update, locations: [] } });

    await updateOrganizationProfile(update);
    await getPublicOrganizationProfile();

    expect(api.put).toHaveBeenCalledWith("/api/admin/organization/profile", update);
    expect(api.get).toHaveBeenCalledWith(
      "/api/public/tenants/elsa-beauty/organizations/elsa-beauty/profile"
    );
    expect(update).not.toHaveProperty("slug");
  });
});
