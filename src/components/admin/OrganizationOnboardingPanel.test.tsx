import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import OrganizationOnboardingPanel from "./OrganizationOnboardingPanel";
import type {
  BusinessContext,
  LocationReadiness,
  ManagedLocation,
  OrganizationStaffMember,
} from "@/services/api/types";

const businessContext: BusinessContext = {
  tenant: { id: "tenant-1", name: "Elsa Beauty", slug: "elsa-beauty" },
  organization: { id: "organization-1", name: "Elsa Beauty", slug: "elsa-beauty" },
  location: {
    id: "location-1",
    name: "Huvudsalong",
    slug: "huvudsalong",
    timeZoneId: "Europe/Stockholm",
  },
  memberships: {
    tenantRole: "Owner",
    organizationRole: "Administrator",
    locationRole: "Manager",
  },
};

const locations: ManagedLocation[] = [
  {
    id: "location-1",
    name: "Huvudsalong",
    slug: "huvudsalong",
    timeZoneId: "Europe/Stockholm",
    addressLine1: null,
    addressLine2: null,
    postalCode: null,
    city: null,
    countryCode: null,
    contactEmail: null,
    contactPhone: null,
    visitInstructions: null,
    isPublic: false,
    isDefault: true,
    isActive: true,
    employeeCount: 1,
  },
  {
    id: "location-2",
    name: "Göteborg Centrum",
    slug: "goteborg-centrum",
    timeZoneId: "Europe/Stockholm",
    addressLine1: "Kungsgatan 1",
    addressLine2: null,
    postalCode: "411 19",
    city: "Göteborg",
    countryCode: "SE",
    contactEmail: null,
    contactPhone: null,
    visitInstructions: null,
    isPublic: false,
    isDefault: false,
    isActive: true,
    employeeCount: 0,
  },
];

const staff: OrganizationStaffMember[] = [
  {
    userId: "employee-1",
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@example.test",
    locations: [{ locationId: "location-1", locationName: "Huvudsalong" }],
  },
];

const readiness: Record<string, LocationReadiness> = {
  "location-1": {
    locationId: "location-1",
    locationName: "Huvudsalong",
    activeServiceCount: 7,
    assignedEmployeeCount: 1,
    eligibleEmployeeCount: 1,
    scheduledEmployeeCount: 1,
    bookableEmployeeCount: 1,
    isBookingReady: true,
    missingRequirements: [],
  },
  "location-2": {
    locationId: "location-2",
    locationName: "Göteborg Centrum",
    activeServiceCount: 7,
    assignedEmployeeCount: 0,
    eligibleEmployeeCount: 0,
    scheduledEmployeeCount: 0,
    bookableEmployeeCount: 0,
    isBookingReady: false,
    missingRequirements: ["assigned_employee", "service_eligibility", "future_work_day"],
  },
};

describe("OrganizationOnboardingPanel", () => {
  it("summarizes setup in customer-facing language", () => {
    render(
      <MemoryRouter>
        <OrganizationOnboardingPanel
          businessContext={businessContext}
          locations={locations}
          staff={staff}
          readiness={readiness}
        />
      </MemoryRouter>
    );

    const panel = screen.getByRole("region", { name: "Gör salongen bokningsklar" });
    expect(panel).toHaveTextContent(/innan kunder kan boka hos Elsa Beauty/i);
    expect(screen.getAllByText(/1 av 2 platser kan ta emot bokningar/i)).not.toHaveLength(0);
    expect(panel).not.toHaveTextContent(
      /backend|readiness|serverkontext|runtime|TBD|betalningsägarskap|kommersiell aktivering/i
    );
    expect(screen.getByRole("heading", { name: "Placera personal på plats" })).toBeInTheDocument();
    expect(screen.getByText(/Ingen medarbetare är tillagd på Göteborg Centrum/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Hantera placeringar" })).toHaveAttribute(
      "href",
      "#locations-heading"
    );
    expect(screen.getByRole("link", { name: "Hantera tjänster" })).toHaveAttribute(
      "href",
      "/admin/services"
    );
    expect(screen.getByRole("link", { name: "Hantera personal" })).toHaveAttribute(
      "href",
      "/admin/staff"
    );
  });

  it("shows a clear ready state without exposing an activation control", () => {
    render(
      <MemoryRouter>
        <OrganizationOnboardingPanel
          businessContext={businessContext}
          locations={locations}
          staff={staff}
          readiness={{
            ...readiness,
            "location-2": {
              ...readiness["location-2"],
              assignedEmployeeCount: 1,
              eligibleEmployeeCount: 1,
              scheduledEmployeeCount: 1,
              bookableEmployeeCount: 1,
              isBookingReady: true,
              missingRequirements: [],
            },
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getAllByText(/2 av 2 platser kan ta emot bokningar/i)).not.toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Allt är klart för bokning" })).toBeInTheDocument();
    expect(screen.getByText(/Kunder kan boka de tjänster och tider som är tillgängliga/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /aktivera/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /aktivera/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /tenant|organization|location/i })).not.toBeInTheDocument();
  });

  it("prioritizes services before staff configuration", () => {
    render(
      <MemoryRouter>
        <OrganizationOnboardingPanel
          businessContext={businessContext}
          locations={locations}
          staff={[]}
          readiness={{
            "location-1": {
              ...readiness["location-1"],
              activeServiceCount: 0,
              assignedEmployeeCount: 0,
              eligibleEmployeeCount: 0,
              scheduledEmployeeCount: 0,
              bookableEmployeeCount: 0,
              isBookingReady: false,
              missingRequirements: [
                "active_service",
                "assigned_employee",
                "service_eligibility",
                "future_work_day",
              ],
            },
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByRole("heading", { name: "Lägg till en aktiv tjänst" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Gå till Tjänster" })[0]).toHaveAttribute(
      "href",
      "/admin/services"
    );
    expect(screen.queryByRole("link", { name: "Bjud in medarbetare" })).not.toBeInTheDocument();
  });
});
