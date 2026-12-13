import React from "react";
import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { useBrand } from "@/contexts/BrandContext";
import { locationPath } from "@/services/bookingLocation";

/**
 * Salongerna kliniken har publicerat.
 *
 * Renderar ingenting när det bara finns en. Ett val med ett alternativ är inget
 * val, och en klinik med en salong ska aldrig behöva se att flera är möjliga.
 */
const OurLocations: React.FC = () => {
  const { profile } = useBrand();

  if (profile.locations.length < 2) {
    return null;
  }

  return (
    <section
      id="salonger"
      aria-labelledby="salonger-rubrik"
      className="bg-base-200/60 py-16 dark:bg-base-200/40"
    >
      <div className="container mx-auto px-4">
        <h2
          id="salonger-rubrik"
          className="font-display text-3xl font-semibold text-center"
        >
          Våra salonger
        </h2>
        <p className="mt-3 text-center text-base-content/70">
          Välj den som passar dig bäst.
        </p>

        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {profile.locations.map((location) => (
            <li key={location.id}>
              <Link
                to={locationPath(location.slug)}
                className="card h-full bg-base-100 shadow-sm transition hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <div className="card-body">
                  <h3 className="card-title font-display text-xl">{location.name}</h3>
                  <p className="flex items-start gap-2 text-sm text-base-content/70">
                    <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>
                      {location.addressLine1}
                      <br />
                      {location.postalCode} {location.city}
                    </span>
                  </p>
                  <span className="mt-2 font-medium text-primary">
                    Se salongen och boka
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default OurLocations;
