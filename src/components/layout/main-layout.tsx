import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/services/api/authContext";
import { homePathForRole } from "@/services/roleHome";
import ModeToggle from "@/components/mode-toggle";
import Logo from "@/components/Logo";
import Footer from "@/components/layout/Footer";
import NotificationCenter from "@/components/NotificationCenter";
import SkipLink, { MAIN_CONTENT_ID } from "@/components/SkipLink";
import DisclosureMenu from "@/components/DisclosureMenu";
import { useBusinessContext } from "@/contexts/BusinessContextContext";
import { reloadCurrentDocument } from "@/services/browserNavigation";
import {
  Menu,
  Home,
  Scissors,
  Calendar,
  LogOut,
  Building2,
  MapPin,
  Users,
  BarChart3,
  Clock3,
  CalendarPlus,
  History,
  ScrollText,
} from "lucide-react";

interface MainLayoutProps {
  children: React.ReactNode;
}

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const {
    businessContext,
    isLoading: contextLoading,
    error: contextError,
    availableLocations = [],
    areLocationsLoading = false,
    locationError,
    isSwitchingLocation,
    switchLocationError,
    switchLocation,
    reload,
  } = useBusinessContext();
  const navigate = useNavigate();

  const role = user?.role?.toLowerCase() || "";
  const isAdmin = role.includes("admin");
  const isEmployee = role.includes("employee");

  const customerNavItems = [
    { to: "/dashboard", label: "Översikt", icon: Home, end: true },
    { to: "/services", label: "Behandlingar", icon: Scissors, end: true },
    { to: "/bookings", label: "Boka tid", icon: CalendarPlus, end: true },
    { to: "/bookings/history", label: "Mina bokningar", icon: History, end: true },
  ];
  const employeeNavItems = [
    { to: "/employee", label: "Översikt", icon: Home, end: true },
    { to: "/employee/bookings", label: "Mina bokningar", icon: Calendar, end: true },
    { to: "/employee/schedule", label: "Schema", icon: Clock3, end: true },
  ];
  const adminNavItems = [
    { to: "/admin", label: "Översikt", icon: Home, end: true },
    { to: "/admin/bookings", label: "Bokningar", icon: Calendar, end: true },
    { to: "/admin/staff", label: "Personal", icon: Users, end: true },
    { to: "/admin/locations", label: "Platser", icon: MapPin, end: true },
    { to: "/admin/services", label: "Tjänster", icon: Scissors, end: true },
    { to: "/admin/reports", label: "Rapporter", icon: BarChart3, end: true },
    { to: "/admin/handelselogg", label: "Händelselogg", icon: ScrollText, end: true },
  ];
  // Incheckningen bor i medarbetarens egen översikt sedan receptionssidan togs
  // bort — två sidor visade samma dag, och den som var ledig fick byta sida
  // för att öppna dörren.
  const navItems = isAdmin
    ? adminNavItems
    : isEmployee
      ? employeeNavItems
      : customerNavItems;
  const roleHome = homePathForRole(user?.role);

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const handleLocationChange = async (locationId: string) => {
    if (!businessContext || locationId === businessContext.location.id) return;
    if (await switchLocation(locationId)) {
      reloadCurrentDocument();
    }
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    [
      "btn btn-ghost btn-sm rounded-full transition",
      isActive
        ? "bg-primary/10 text-primary ring-1 ring-primary/20"
        : "text-base-content/80 hover:bg-base-200",
    ].join(" ");

  return (
    <div className="flex flex-col min-h-screen">
      <SkipLink />
      {/* Polished Navbar */}
      <div className="navbar sticky top-0 z-40 bg-base-100/80 supports-[backdrop-filter]:bg-base-100/70 backdrop-blur border-b border-base-300/60 shadow-sm">
        {/* Left: Mobile menu + Brand */}
        <div className="navbar-start">
          {/* Mobile dropdown */}
          <DisclosureMenu
            label="Öppna huvudmeny"
            trigger={<Menu className="h-5 w-5" aria-hidden="true" />}
            rootClassName="dropdown lg:hidden"
            buttonClassName="btn btn-ghost"
            panelClassName="dropdown-content mt-3 z-[1] w-56 rounded-box bg-base-100 p-2 shadow-lg"
          >
            <ul className="menu menu-sm">
              {navItems.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink to={to} end={end} className={linkClass}>
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
              <li className="mt-2">
                <button onClick={handleLogout} className="btn btn-ghost btn-sm">
                  <LogOut className="h-4 w-4" />
                  Logga ut
                </button>
              </li>
            </ul>
          </DisclosureMenu>

          <button
            className="btn btn-ghost px-2"
            onClick={() => navigate(roleHome)}
            aria-label="Till din översikt"
          >
            <Logo markSize={24} />
          </button>
        </div>

        {/* Center: Desktop nav */}
        <div className="navbar-center hidden lg:flex">
          <nav className="flex items-center gap-2" aria-label="Arbetsnavigation">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={linkClass}>
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Right: Theme + Notifications + Avatar */}
        <div className="navbar-end">
          <div className="mr-1">
            <ModeToggle />
          </div>
          <div className="mr-1">
            <NotificationCenter userId={user?.id} />
          </div>
          <DisclosureMenu
            label="Öppna profilmeny"
            rootClassName="dropdown dropdown-end"
            buttonClassName="btn btn-circle avatar placeholder"
            panelClassName="dropdown-content end-0 mt-3 z-[1] w-56 rounded-box bg-base-100 p-2 shadow-lg"
            trigger={
              <>
              {user?.avatarUrl ? (
                <div className="w-10 rounded-full ring-1 ring-primary/20">
                  <img src={user.avatarUrl} alt="Din profilbild" />
                </div>
              ) : (
                <div className="bg-primary/15 text-primary rounded-full w-10 h-10 flex items-center justify-center pt-2 ring-1 ring-primary/20">
                  <span className="text-xl leading-none">
                    {user?.firstName?.charAt(0) || "U"}
                  </span>
                </div>
              )}
              </>
            }
          >
            <ul
              className="menu menu-sm"
            >
              <li className="menu-title px-4 py-2">
                <span className="text-sm font-medium">
                  {user?.firstName || user?.email || "Användare"}
                </span>
                {user?.role && (
                  <span className="text-xs text-base-content/60">
                    {isAdmin
                      ? "Administratör"
                      : isEmployee
                        ? "Medarbetare"
                        : "Kund"}
                  </span>
                )}
              </li>
              <li aria-hidden="true" className="divider my-0"></li>
              <li>
                <button onClick={() => navigate("/profile")}>Profil</button>
              </li>
              <li>
                <button onClick={handleLogout}>
                  <LogOut className="h-4 w-4" />
                  Logga ut
                </button>
              </li>
            </ul>
          </DisclosureMenu>
        </div>
      </div>

      <div className="border-b border-base-300/60 bg-base-100">
        <div className="mx-auto flex min-h-9 max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-1 text-xs text-base-content/70 sm:px-6 lg:px-10">
          {businessContext ? (
            <p
              className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1"
              aria-label={`Aktiv organisation ${businessContext.organization.name}, plats ${businessContext.location.name}`}
            >
              <span className="inline-flex min-w-0 items-center gap-1 font-medium text-base-content">
                <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="text-base-content/80">Organisation:</span>
                <span className="truncate">{businessContext.organization.name}</span>
              </span>
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="text-base-content/80">Plats:</span>
                <span className="truncate">{businessContext.location.name}</span>
              </span>
            </p>
          ) : contextLoading ? (
            <p role="status">Hämtar aktiv verksamhet...</p>
          ) : contextError ? (
            <div role="alert" className="flex flex-wrap items-center gap-2 py-1">
              <span>{contextError}</span>
              <button type="button" className="link link-hover" onClick={reload}>
                Försök igen
              </button>
            </div>
          ) : null}
          {(isAdmin || isEmployee) && businessContext && availableLocations.length > 1 ? (
            <label className="ml-auto flex min-w-0 items-center gap-2 font-medium text-base-content">
              <span className="whitespace-nowrap">Aktiv plats</span>
              <select
                className="select select-bordered select-xs min-h-8 max-w-[12rem]"
                value={businessContext.location.id}
                onChange={(event) => void handleLocationChange(event.target.value)}
                disabled={isSwitchingLocation}
                aria-describedby={switchLocationError ? "location-switch-error" : undefined}
              >
                {availableLocations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {(isAdmin || isEmployee) && areLocationsLoading && businessContext ? (
            <span className="ml-auto" role="status">Hämtar platser...</span>
          ) : null}
          {(isAdmin || isEmployee) && locationError ? (
            <span className="ml-auto" role="alert">{locationError}</span>
          ) : null}
          {isSwitchingLocation ? <span role="status">Byter plats...</span> : null}
          {switchLocationError ? (
            <span id="location-switch-error" role="alert">{switchLocationError}</span>
          ) : null}
        </div>
      </div>

      {/* Main Content — tonad yta i ljust läge så korten (base-100) lyfter;
          mörkt läge återgår till ren bas */}
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className="flex-1 p-6 bg-base-200/40 dark:bg-transparent focus:outline-none"
      >
        {children}
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default MainLayout;
