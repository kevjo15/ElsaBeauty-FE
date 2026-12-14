import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import MainLayout from "./main-layout";

const state = vi.hoisted(() => ({
  role: "Customer",
  availableLocations: [] as Array<{ id: string; name: string; slug: string; timeZoneId: string }>,
  switchLocation: vi.fn(),
  reloadDocument: vi.fn(),
  locationRole: null as string | null,
}));

vi.mock("@/services/api/authContext", () => ({
  useAuth: () => ({
    user: {
      id: "user-1",
      role: state.role,
      firstName: "Test",
      email: "test@example.com",
    },
    logout: vi.fn(),
  }),
}));

vi.mock("@/contexts/BusinessContextContext", () => ({
  useBusinessContext: () => ({
    businessContext: {
      organization: { name: "Elsa Beauty" },
      location: { id: "location-1", name: "Stockholm" },
      memberships: {
        tenantRole: null,
        organizationRole: null,
        locationRole: state.locationRole,
      },
    },
    availableLocations: state.availableLocations,
    areLocationsLoading: false,
    locationError: null,
    isSwitchingLocation: false,
    switchLocationError: null,
    switchLocation: state.switchLocation,
    isLoading: false,
    error: null,
    reload: vi.fn(),
  }),
}));

vi.mock("@/services/browserNavigation", () => ({
  reloadCurrentDocument: state.reloadDocument,
}));

vi.mock("@/components/NotificationCenter", () => ({ default: () => null }));
vi.mock("@/components/mode-toggle", () => ({ default: () => null }));
vi.mock("@/components/Logo", () => ({ default: () => <span>Elsa Beauty</span> }));
vi.mock("@/components/layout/Footer", () => ({ default: () => null }));
vi.mock("@/components/SkipLink", () => ({
  MAIN_CONTENT_ID: "main-content",
  default: () => null,
}));
vi.mock("@/components/DisclosureMenu", () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const renderLayout = () =>
  render(
    <MemoryRouter>
      <MainLayout>
        <p>Sidinnehåll</p>
      </MainLayout>
    </MemoryRouter>
  );

describe("MainLayout role navigation", () => {
  beforeEach(() => {
    state.role = "Customer";
    state.availableLocations = [];
    state.locationRole = null;
    state.switchLocation.mockReset();
    state.reloadDocument.mockReset();
  });

  it("shows only the customer journey for customers", () => {
    renderLayout();

    expect(screen.getAllByRole("link", { name: "Behandlingar" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Boka tid" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Mina bokningar" })).not.toHaveLength(0);
    expect(screen.queryByRole("link", { name: "Personal" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Rapporter" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Schema" })).not.toBeInTheDocument();
  });

  it("shows an operational workspace without customer booking links for employees", () => {
    state.role = "Employee";
    renderLayout();

    expect(screen.getAllByRole("link", { name: "Mina bokningar" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Schema" })).not.toHaveLength(0);
    expect(screen.queryByRole("link", { name: "Behandlingar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Boka tid" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Personal" })).not.toBeInTheDocument();
  });

  /**
   * Incheckningen bor i medarbetarens egen översikt sedan receptionssidan togs
   * bort. Menyn ska därför inte längre ha någon egen receptionsflik — och
   * behandlaren ska ha kvar sina tre egna vyer.
   */
  it("gives staff their own views and no separate reception tab", () => {
    state.role = "Employee";
    state.locationRole = "Employee";
    renderLayout();

    expect(screen.queryByRole("link", { name: "Reception" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Schema" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Mina bokningar" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Översikt" })).not.toHaveLength(0);
    expect(screen.queryByRole("link", { name: "Personal" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Tjänster" })).not.toBeInTheDocument();
  });

  it("shows administration areas without customer booking links for administrators", () => {
    state.role = "Admin";
    renderLayout();

    expect(screen.getAllByRole("link", { name: "Bokningar" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Personal" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Platser" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Tjänster" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Rapporter" })).not.toHaveLength(0);
    expect(screen.queryByRole("link", { name: "Behandlingar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Boka tid" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Mina bokningar" })).not.toBeInTheDocument();
  });

  it("reloads the operational workspace only after the server confirms a location switch", async () => {
    const user = userEvent.setup();
    state.role = "Admin";
    state.availableLocations = [
      { id: "location-1", name: "Stockholm", slug: "stockholm", timeZoneId: "Europe/Stockholm" },
      { id: "location-2", name: "Göteborg", slug: "goteborg", timeZoneId: "Europe/Stockholm" },
    ];
    state.switchLocation.mockResolvedValue(true);
    renderLayout();

    await user.selectOptions(screen.getByRole("combobox", { name: "Aktiv plats" }), "location-2");

    expect(state.switchLocation).toHaveBeenCalledWith("location-2");
    expect(state.reloadDocument).toHaveBeenCalledTimes(1);
  });

  it("does not reload when the server rejects a location switch", async () => {
    const user = userEvent.setup();
    state.role = "Employee";
    state.availableLocations = [
      { id: "location-1", name: "Stockholm", slug: "stockholm", timeZoneId: "Europe/Stockholm" },
      { id: "location-2", name: "Göteborg", slug: "goteborg", timeZoneId: "Europe/Stockholm" },
    ];
    state.switchLocation.mockResolvedValue(false);
    renderLayout();

    await user.selectOptions(screen.getByRole("combobox", { name: "Aktiv plats" }), "location-2");

    expect(state.switchLocation).toHaveBeenCalledWith("location-2");
    expect(state.reloadDocument).not.toHaveBeenCalled();
  });
});
