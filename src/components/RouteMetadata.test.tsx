import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { describe, expect, it } from "vitest";
import RouteMetadata from "./RouteMetadata";
import { getRouteTitle } from "./routeTitles";

const NavigateToHistory = () => {
  const navigate = useNavigate();
  return <button onClick={() => navigate("/bookings/history")}>Byt sida</button>;
};

describe("RouteMetadata", () => {
  it("provides a stable title for every current route shape and unknown routes", () => {
    const expectedTitles: Record<string, string> = {
      "/": "Startsida",
      "/register": "Registrera konto",
      "/login": "Logga in",
      "/forgot-password": "Glömt lösenord",
      "/reset-password": "Återställ lösenord",
      "/confirm-email": "Bekräfta e-post",
      "/accept-staff-invitation": "Aktivera medarbetarkonto",
      "/services": "Behandlingar",
      "/service/service-1": "Behandling",
      "/privacy": "Integritetspolicy",
      "/terms": "Användarvillkor",
      "/dashboard": "Översikt",
      "/bookings": "Boka tid",
      "/booking-confirmation": "Bokningsbekräftelse",
      "/booking-confirmation/booking-1": "Bokningsbekräftelse",
      "/payment-return": "Betalningsstatus",
      "/bookings/history": "Mina bokningar",
      "/employee": "Min arbetsöversikt",
      "/employee/bookings": "Mina bokningar",
      "/employee/schedule": "Mitt schema",
      "/admin": "Administrativ översikt",
      "/admin/bookings": "Bokningar",
      "/admin/staff": "Personal",
      "/admin/locations": "Platser",
      "/admin/services": "Tjänster",
      "/admin/reports": "Rapporter",
      "/chat/booking-1": "Bokningschatt",
      "/profile": "Profil",
      "/home": "Översikt",
      "/missing": "Sidan hittades inte",
    };

    for (const [path, title] of Object.entries(expectedTitles)) {
      expect(getRouteTitle(path)).toBe(`${title} | Elsa Beauty`);
    }
  });

  it("updates the document title after client-side navigation", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/services"]}>
        <RouteMetadata />
        <NavigateToHistory />
      </MemoryRouter>
    );

    await waitFor(() => expect(document.title).toBe("Behandlingar | Elsa Beauty"));
    await user.click(screen.getByRole("button", { name: "Byt sida" }));
    await waitFor(() => expect(document.title).toBe("Mina bokningar | Elsa Beauty"));
  });
});
