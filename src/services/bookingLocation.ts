/**
 * Filialen besökaren är på, hämtad ur adressen: /salonger/majorna.
 *
 * Kliniken har en domän. Har den flera salonger står det i adressen vilken man
 * tittar på, och varje bokningsanrop måste bära samma svar — annars visas tider
 * för en salong och bokas på en annan.
 *
 * Prefixet /salonger är medvetet: platser bor i sin egen del av adressrymden,
 * så en ny sida kan aldrig ta över en salongs adress.
 */
export const BOOKING_LOCATION_HEADER = "X-Booking-Location";

export const LOCATIONS_PATH_PREFIX = "salonger";

/**
 * Läser filialens slug ur en sökväg. Servern avgör sedan om den finns, tillhör
 * kliniken och är publicerad — den här funktionen läser bara adressen.
 */
export function readLocationSlug(pathname: string): string | null {
  const segments = pathname.split("/").filter(Boolean);

  if (segments[0] !== LOCATIONS_PATH_PREFIX) {
    return null;
  }

  const slug = segments[1];
  return slug ? decodeURIComponent(slug) : null;
}

/** Filialen för den sida som visas just nu. */
export function currentLocationSlug(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  return readLocationSlug(window.location.pathname);
}

/** Adressen till en filial, eller till dess bokningsflöde. */
export function locationPath(slug: string, page?: "boka"): string {
  const base = `/${LOCATIONS_PATH_PREFIX}/${encodeURIComponent(slug)}`;
  return page ? `${base}/${page}` : base;
}
