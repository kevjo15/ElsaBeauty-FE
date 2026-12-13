import { matchPath } from "react-router-dom";

const brandName = "Elsa Beauty";

const routeTitles = [
  { path: "/", title: "Startsida" },
  { path: "/register", title: "Registrera konto" },
  { path: "/login", title: "Logga in" },
  { path: "/forgot-password", title: "Glömt lösenord" },
  { path: "/reset-password", title: "Återställ lösenord" },
  { path: "/confirm-email", title: "Bekräfta e-post" },
  { path: "/accept-staff-invitation", title: "Aktivera medarbetarkonto" },
  { path: "/services", title: "Behandlingar" },
  { path: "/service/:id", title: "Behandling" },
  { path: "/privacy", title: "Integritetspolicy" },
  { path: "/terms", title: "Användarvillkor" },
  { path: "/dashboard", title: "Översikt" },
  { path: "/bookings", title: "Boka tid" },
  { path: "/boka/hantera", title: "Din bokning" },
  { path: "/booking-confirmation/:bookingId?", title: "Bokningsbekräftelse" },
  { path: "/payment-return", title: "Betalningsstatus" },
  { path: "/bookings/history", title: "Mina bokningar" },
  { path: "/employee", title: "Min arbetsöversikt" },
  { path: "/employee/bookings", title: "Mina bokningar" },
  { path: "/employee/schedule", title: "Mitt schema" },
  { path: "/admin", title: "Administrativ översikt" },
  { path: "/admin/bookings", title: "Bokningar" },
  { path: "/admin/staff", title: "Personal" },
  { path: "/admin/locations", title: "Platser" },
  { path: "/admin/services", title: "Tjänster" },
  { path: "/admin/reports", title: "Rapporter" },
  { path: "/admin/handelselogg", title: "Händelselogg" },
  { path: "/admin/betalningar", title: "Betalningar" },
  { path: "/chat/:bookingId", title: "Bokningschatt" },
  { path: "/profile", title: "Profil" },
  { path: "/home", title: "Översikt" },
] as const;

export const getRouteTitle = (pathname: string) => {
  const match = routeTitles.find(({ path }) =>
    matchPath({ path, end: true }, pathname)
  );
  return `${match?.title ?? "Sidan hittades inte"} | ${brandName}`;
};
