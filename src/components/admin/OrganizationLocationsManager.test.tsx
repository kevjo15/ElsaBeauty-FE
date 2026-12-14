import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

const apiMocks = vi.hoisted(() => ({
  getManagedLocations: vi.fn(),
  createManagedLocation: vi.fn(),
  getOrganizationStaff: vi.fn(),
  getLocationReadiness: vi.fn(),
  inviteOrganizationStaff: vi.fn(),
  setEmployeeLocationAssignment: vi.fn(),
  updateManagedLocation: vi.fn(),
}));

vi.mock("@/services/api/organizationAdministrationAPI", () => apiMocks);
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("./OrganizationProfileManager", () => ({
  default: () => <div>Verksamhetsprofil</div>,
}));
vi.mock("@/contexts/BrandContext", () => ({
  useBrand: () => ({ reload: vi.fn().mockResolvedValue(undefined) }),
}));
vi.mock("@/contexts/BusinessContextContext", () => ({
  useBusinessContext: () => ({
    reload: vi.fn(),
    businessContext: {
      tenant: { id: "tenant-1", name: "Elsa Beauty", slug: "elsa-beauty" },
      organization: { id: "organization-1", name: "Elsa Beauty", slug: "elsa-beauty" },
      location: {
        id: "location-1",
        name: "Huvudsalong",
        slug: "default",
        timeZoneId: "Europe/Stockholm",
      },
      memberships: {
        tenantRole: "Owner",
        organizationRole: "Administrator",
        locationRole: "Manager",
      },
    },
  }),
}));

import OrganizationLocationsManager from "./OrganizationLocationsManager";

const locations = [
  {
    id: "location-1",
    name: "Huvudsalong",
    slug: "default",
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

const staff = [
  {
    userId: "employee-1",
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@example.com",
    locations: [{ locationId: "location-1", locationName: "Huvudsalong" }],
  },
];

describe("OrganizationLocationsManager", () => {
  beforeEach(() => {
    apiMocks.getManagedLocations.mockReset().mockResolvedValue(locations);
    apiMocks.getOrganizationStaff.mockReset().mockResolvedValue(staff);
    apiMocks.getLocationReadiness.mockReset().mockImplementation((locationId: string) =>
      Promise.resolve({
        locationId,
        locationName: locationId === "location-1" ? "Huvudsalong" : "Göteborg Centrum",
        activeServiceCount: 7,
        assignedEmployeeCount: locationId === "location-1" ? 1 : 0,
        eligibleEmployeeCount: locationId === "location-1" ? 1 : 0,
        scheduledEmployeeCount: locationId === "location-1" ? 1 : 0,
        bookableEmployeeCount: locationId === "location-1" ? 1 : 0,
        isBookingReady: locationId === "location-1",
        missingRequirements: locationId === "location-1" ? [] : ["assigned_employee"],
      })
    );
    apiMocks.inviteOrganizationStaff.mockReset().mockResolvedValue({ emailSent: true });
    apiMocks.createManagedLocation.mockReset().mockResolvedValue(locations[1]);
    apiMocks.updateManagedLocation.mockReset().mockResolvedValue(locations[1]);
    apiMocks.setEmployeeLocationAssignment.mockReset().mockResolvedValue(undefined);
  });

  it("creates a location through the server contract", async () => {
    const user = userEvent.setup();
    const onLocationsChanged = vi.fn();
    render(<MemoryRouter><OrganizationLocationsManager onLocationsChanged={onLocationsChanged} /></MemoryRouter>);

    const name = await screen.findByRole("textbox", { name: "Platsens namn" });
    await user.type(name, "Malmö Studio");
    await user.type(screen.getByRole("textbox", { name: "Gatuadress" }), "Storgatan 2");
    await user.type(screen.getByRole("textbox", { name: "Postnummer" }), "211 22");
    await user.type(screen.getByRole("textbox", { name: "Ort" }), "Malmö");
    await user.click(screen.getByRole("button", { name: "Skapa plats" }));

    await waitFor(() =>
      expect(apiMocks.createManagedLocation).toHaveBeenCalledWith({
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
      })
    );
    expect(name).toHaveValue("");
    expect(onLocationsChanged).toHaveBeenCalledTimes(1);
  }, 15_000);

  /**
   * Webbadressen är den länk kliniken sätter i annonser och i sin bio. Den ska
   * kunna väljas, inte bara härledas ur namnet.
   */
  it("lets the clinic choose the public web address itself", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><OrganizationLocationsManager /></MemoryRouter>);

    await user.type(
      await screen.findByRole("textbox", { name: "Platsens namn" }),
      "Majorna Studio"
    );
    await user.type(screen.getByRole("textbox", { name: "Webbadress" }), "majorna");
    await user.type(screen.getByRole("textbox", { name: "Gatuadress" }), "Storgatan 2");
    await user.type(screen.getByRole("textbox", { name: "Postnummer" }), "414 62");
    await user.type(screen.getByRole("textbox", { name: "Ort" }), "Göteborg");
    await user.click(screen.getByRole("button", { name: "Skapa plats" }));

    await waitFor(() =>
      expect(apiMocks.createManagedLocation).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Majorna Studio", slug: "majorna" })
      )
    );
  }, 15_000);

  /**
   * Tom adress betyder "härled ur namnet". Skickas tomsträng ber vi servern
   * spara en tom adress.
   */
  it("leaves the address to the server when the clinic does not fill it in", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><OrganizationLocationsManager /></MemoryRouter>);

    await user.type(
      await screen.findByRole("textbox", { name: "Platsens namn" }),
      "Malmö Studio"
    );
    await user.type(screen.getByRole("textbox", { name: "Gatuadress" }), "Storgatan 2");
    await user.type(screen.getByRole("textbox", { name: "Postnummer" }), "211 22");
    await user.type(screen.getByRole("textbox", { name: "Ort" }), "Malmö");
    await user.click(screen.getByRole("button", { name: "Skapa plats" }));

    await waitFor(() => expect(apiMocks.createManagedLocation).toHaveBeenCalled());
    expect(apiMocks.createManagedLocation.mock.calls[0][0].slug).toBeUndefined();
  }, 15_000);

  it("places existing staff at a second location and reflects current assignments", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><OrganizationLocationsManager /></MemoryRouter>);

    const current = await screen.findByRole("checkbox", {
      name: "Ada Lovelace på Huvudsalong",
    });
    const second = screen.getByRole("checkbox", {
      name: "Ada Lovelace på Göteborg Centrum",
    });
    expect(current).toBeChecked();
    expect(second).not.toBeChecked();

    await user.click(second);

    await waitFor(() =>
      expect(apiMocks.setEmployeeLocationAssignment).toHaveBeenCalledWith(
        "location-2",
        "employee-1",
        true
      )
    );
  }, 15_000);

  it("allows only a booking-ready location to be made visible to customers", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><OrganizationLocationsManager /></MemoryRouter>);

    const readyCard = (await screen.findByRole("heading", { name: "Huvudsalong" })).closest("article");
    const incompleteCard = screen.getByRole("heading", { name: "Göteborg Centrum" }).closest("article");
    expect(readyCard).not.toBeNull();
    expect(incompleteCard).not.toBeNull();

    await user.click(within(incompleteCard!).getByRole("button", { name: "Redigera plats" }));
    expect(within(incompleteCard!).getByRole("checkbox", {
      name: /Visa platsen för kunder/,
    })).toBeDisabled();
    await user.click(within(incompleteCard!).getByRole("button", { name: "Avbryt" }));

    await user.click(within(readyCard!).getByRole("button", { name: "Redigera plats" }));
    await user.type(within(readyCard!).getByRole("textbox", { name: "Gatuadress" }), "Storgatan 1");
    await user.type(within(readyCard!).getByRole("textbox", { name: "Postnummer" }), "111 22");
    await user.type(within(readyCard!).getByRole("textbox", { name: "Ort" }), "Stockholm");
    await user.click(within(readyCard!).getByRole("checkbox", {
      name: /Visa platsen för kunder/,
    }));
    await user.click(within(readyCard!).getByRole("button", { name: "Spara uppgifter" }));

    await waitFor(() =>
      expect(apiMocks.updateManagedLocation).toHaveBeenCalledWith("location-1", {
        name: "Huvudsalong",
        // Adressen skickas oförändrad: den följer inte med en namnändring,
        // eftersom en länk kliniken delat inte får sluta fungera.
        slug: "default",
        timeZoneId: "Europe/Stockholm",
        addressLine1: "Storgatan 1",
        addressLine2: null,
        postalCode: "111 22",
        city: "Stockholm",
        countryCode: "SE",
        contactEmail: null,
        contactPhone: null,
        visitInstructions: null,
        isPublic: true,
      })
    );
  }, 15_000);

  it("invites staff without an admin-supplied password and shows booking status", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><OrganizationLocationsManager /></MemoryRouter>);

    expect(await screen.findAllByText("Redo för bokning")).not.toHaveLength(0);
    expect(screen.getAllByText("Att göra kvar")).not.toHaveLength(0);
    expect(screen.getByRole("link", { name: "Personal" })).toHaveAttribute("href", "/admin/staff");
    expect(screen.getByRole("link", { name: "Hantera placeringar" })).toHaveAttribute(
      "href",
      "#locations-heading"
    );

    await user.type(screen.getByRole("textbox", { name: "Förnamn" }), "Grace");
    await user.type(screen.getByRole("textbox", { name: "Efternamn" }), "Hopper");
    await user.type(screen.getByRole("textbox", { name: "E-postadress" }), "grace@example.test");
    await user.selectOptions(screen.getByRole("combobox", { name: "Plats" }), "location-2");
    await user.click(screen.getByRole("button", { name: "Skicka inbjudan" }));

    await waitFor(() => expect(apiMocks.inviteOrganizationStaff).toHaveBeenCalledWith({
      locationId: "location-2",
      firstName: "Grace",
      lastName: "Hopper",
      email: "grace@example.test",
      role: "Employee",
    }));
    expect(screen.queryByLabelText(/lösenord/i)).not.toBeInTheDocument();
    expect(await screen.findByText(/åtkomsten är skapad och mejlet har skickats/i)).toBeInTheDocument();
  }, 15_000);

  /**
   * Utan den här vägen kunde ingen i appen göra en riktig person till
   * klinikadministratör — kliniken var beroende av det seedade demokontot.
   * Testet kräver att valet når servern, och att formuläret säger vad
   * behörigheten innebär innan man skickar den.
   */
  it("invites a clinic administrator and says what the permission means", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><OrganizationLocationsManager /></MemoryRouter>);

    await screen.findAllByText("Redo för bokning");

    await user.type(screen.getByRole("textbox", { name: "Förnamn" }), "Ada");
    await user.type(screen.getByRole("textbox", { name: "Efternamn" }), "Lovelace");
    await user.type(screen.getByRole("textbox", { name: "E-postadress" }), "ada@example.test");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Behörighet" }),
      "OrganizationAdministrator"
    );
    await user.selectOptions(screen.getByRole("combobox", { name: "Plats" }), "location-2");

    // Formuläret ska säga vad behörigheten innebär innan man delar ut den.
    expect(screen.getByText(/hanterar hela kliniken/i)).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Skicka inbjudan" }));

    await waitFor(() => expect(apiMocks.inviteOrganizationStaff).toHaveBeenCalledWith({
      locationId: "location-2",
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.test",
      role: "OrganizationAdministrator",
    }));
  }, 15_000);
});
