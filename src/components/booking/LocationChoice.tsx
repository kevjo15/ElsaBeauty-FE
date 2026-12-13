import React from "react";
import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import type { PublicLocation } from "@/services/api/types";
import { locationPath } from "@/services/bookingLocation";

interface LocationChoiceProps {
  locations: PublicLocation[];
}

/**
 * Valet av salong ligger före behandlingsvalet, inte som ett steg i det.
 *
 * Skälet är konkret: behandlingar delas mellan salonger, men behörigheten att
 * utföra dem hör till en salong. Väljer kunden behandling först kan hon efter
 * tre steg få veta att ingen på den salongen utför den.
 *
 * Valet är en länk, inte ett tillstånd i sidan — salongen står i adressen, så
 * en omladdning eller en delad länk hamnar rätt.
 */
const LocationChoice: React.FC<LocationChoiceProps> = ({ locations }) => (
  <section aria-labelledby="valj-salong">
    <h2 id="valj-salong" className="text-center font-display text-xl font-semibold">
      Var vill du boka?
    </h2>
    <p className="mt-2 text-center text-base-content/70">
      Behandlingar och tider skiljer sig mellan våra salonger.
    </p>

    <ul className="mx-auto mt-8 grid max-w-2xl gap-4">
      {locations.map((location) => (
        <li key={location.id}>
          <Link
            to={locationPath(location.slug, "boka")}
            className="card w-full bg-base-100 shadow-sm transition hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <div className="card-body flex-row items-center gap-4 py-5">
              <MapPin className="size-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h3 className="font-medium">{location.name}</h3>
                <p className="truncate text-sm text-base-content/70">
                  {location.addressLine1}, {location.postalCode} {location.city}
                </p>
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

export default LocationChoice;
