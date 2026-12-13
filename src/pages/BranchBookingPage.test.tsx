import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicLocation } from "@/services/api/types";

const mocks = vi.hoisted(() => ({
  useServices: vi.fn(),
  useTimeSlots: vi.fn(),
  useAuth: vi.fn(),
  useBrand: vi.fn(),
  getPublicBookableEmployees: vi.fn(),
  getEmployees: vi.fn(),
}));

vi.mock("@/services/api", () => ({ createBooking: vi.fn() }));
vi.mock("@/services/api/userAPI", () => ({ getEmployees: mocks.getEmployees }));
vi.mock("@/hooks/useServices", () => ({ useServices: mocks.useServices }));
vi.mock("@/hooks/useTimeSlots", () => ({ useTimeSlots: mocks.useTimeSlots }));
vi.mock("@/services/api/authContext", () => ({ useAuth: mocks.useAuth }));
vi.mock("@/contexts/BrandContext", () => ({ useBrand: mocks.useBrand }));
vi.mock("@/services/stripe", () => ({ isStripeEnabled: false, stripePromise: null }));
vi.mock("@/services/api/guestBookingAPI", () => ({
  startGuestBookingSession: vi.fn(),
  verifyGuestBookingSession: vi.fn(),
  completeGuestBooking: vi.fn(),
  getPublicBookableEmployees: mocks.getPublicBookableEmployees,
}));
vi.mock("@/components/layout/main-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/layout/public-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/booking/PaymentChoiceModal", () => ({ default: () => null }));

import BookingPage from "./BookingPage";

const branch = (slug: string, name: string): PublicLocation => ({
  id: `id-${slug}`,
  name,
  slug,
  timeZoneId: "Europe/Stockholm",
  addressLine1: "Testgatan 1",
  addressLine2: null,
  postalCode: "411 19",
  city: "Göteborg",
  countryCode: "SE",
  contactEmail: null,
  contactPhone: null,
  visitInstructions: null,
});

function brandWith(locations: PublicLocation[]) {
  return {
    profile: {
      name: "Elsa Beauty",
      slug: "elsa-beauty",
      logoUrl: null,
      primaryColor: "#8E3F58",
      accentColor: "#C25E76",
      contactEmail: null,
      contactPhone: null,
      locations,
    },
    reload: vi.fn(),
  };
}

function renderBookingAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/bookings" element={<BookingPage />} />
        <Route path="/salonger/:locationSlug/boka" element={<BookingPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("choosing a salon before booking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mocks.useAuth.mockReturnValue({ user: null });
    mocks.useServices.mockReturnValue({ services: [], error: null });
    mocks.useTimeSlots.mockReturnValue({
      availableSlots: [],
      loading: false,
      error: null,
    });
    mocks.getPublicBookableEmployees.mockResolvedValue([]);
    mocks.getEmployees.mockResolvedValue([]);
  });

  /**
   * Ditt läge idag. En klinik med en salong ska aldrig se att flera är möjliga.
   */
  it("never asks a single-salon clinic which salon to book at", () => {
    mocks.useBrand.mockReturnValue(brandWith([branch("huvudsalong", "Huvudsalong")]));

    renderBookingAt("/bookings");

    expect(screen.queryByText("Var vill du boka?")).not.toBeInTheDocument();
    expect(screen.getByText("Välj behandling")).toBeInTheDocument();
  });

  it("asks which salon when the clinic has several", () => {
    mocks.useBrand.mockReturnValue(
      brandWith([branch("majorna", "Majorna"), branch("centrum", "Centrum")])
    );

    renderBookingAt("/bookings");

    expect(screen.getByText("Var vill du boka?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Majorna/ })).toHaveAttribute(
      "href",
      "/salonger/majorna/boka"
    );

    // Behandlingsvalet får inte visas ännu: en behandling kan sakna personal
    // på den salong kunden sedan väljer. "Välj behandling" finns däremot som
    // kommande stegetikett i indikatorn, så det är väljarens rubrik som räknas.
    expect(
      screen.queryByRole("heading", { name: "Välj din behandling" })
    ).not.toBeInTheDocument();
  });

  /**
   * Salongen står i adressen, så flödet startar direkt när den är vald.
   */
  it("goes straight into the flow once the address names a salon", () => {
    mocks.useBrand.mockReturnValue(
      brandWith([branch("majorna", "Majorna"), branch("centrum", "Centrum")])
    );

    renderBookingAt("/salonger/majorna/boka");

    expect(screen.queryByText("Var vill du boka?")).not.toBeInTheDocument();
    expect(screen.getByText("Välj behandling")).toBeInTheDocument();
  });

  /**
   * Profilen laddas efter första renderingen. Innan svaret kommit får sidan
   * inte gissa att kliniken har flera salonger.
   */
  it("does not flash the salon question before the clinic profile has loaded", () => {
    mocks.useBrand.mockReturnValue(brandWith([]));

    renderBookingAt("/bookings");

    expect(screen.queryByText("Var vill du boka?")).not.toBeInTheDocument();
  });

  /**
   * Sammanfattningen låg tidigare inuti sista steget och visades bara när allt
   * var valt. Kunden gick alltså igenom fyra val utan att se vad hon höll på
   * att boka.
   */
  it("shows the summary from the first step, with what is still missing", () => {
    mocks.useBrand.mockReturnValue(
      brandWith([branch("majorna", "Majorna"), branch("centrum", "Centrum")])
    );

    renderBookingAt("/salonger/majorna/boka");

    const summary = screen.getByRole("region", { name: "Din bokning" });

    // Salongen är vald, resten är det inte — och det ska synas.
    expect(within(summary).getByText("Majorna")).toBeInTheDocument();
    expect(within(summary).getByText(/Testgatan 1/)).toBeInTheDocument();
    expect(within(summary).getByText("Behandling")).toBeInTheDocument();
    expect(within(summary).getAllByText("—").length).toBeGreaterThan(0);
  });

  /**
   * Med en salong är raden en självklarhet som bara tar plats.
   */
  it("leaves the salon out of the summary when the clinic has only one", () => {
    mocks.useBrand.mockReturnValue(brandWith([branch("huvudsalong", "Huvudsalong")]));

    renderBookingAt("/bookings");

    const summary = screen.getByRole("region", { name: "Din bokning" });
    expect(within(summary).queryByText("Salong")).not.toBeInTheDocument();
  });

  /**
   * Salongen är ett val kunden gjort. Utan den i indikatorn står det
   * "välj behandling" som första steg efter att hon redan valt något.
   */
  it("counts the salon as a completed step once it is chosen", () => {
    mocks.useBrand.mockReturnValue(
      brandWith([branch("majorna", "Majorna"), branch("centrum", "Centrum")])
    );

    renderBookingAt("/salonger/majorna/boka");

    expect(screen.getByText("Välj salong")).toBeInTheDocument();
  });

  /**
   * Indikatorn låg tidigare inuti grenen som salongsvalet ersätter, så första
   * skärmen saknade den helt och flödet såg ut att börja först efteråt.
   */
  it("shows the step indicator already on the salon choice", () => {
    mocks.useBrand.mockReturnValue(
      brandWith([branch("majorna", "Majorna"), branch("centrum", "Centrum")])
    );

    renderBookingAt("/bookings");

    expect(screen.getByText("Välj salong")).toBeInTheDocument();
    expect(screen.getByText("Välj tid")).toBeInTheDocument();
  });

  it("does not show a salon step when there is nothing to choose between", () => {
    mocks.useBrand.mockReturnValue(brandWith([branch("huvudsalong", "Huvudsalong")]));

    renderBookingAt("/bookings");

    expect(screen.queryByText("Välj salong")).not.toBeInTheDocument();
  });
});
