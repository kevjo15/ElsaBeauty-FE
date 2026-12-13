import React from "react";
import { Link, useParams } from "react-router-dom";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import PublicLayout from "@/components/layout/public-layout";
import { useBrand } from "@/contexts/BrandContext";
import { locationPath } from "@/services/bookingLocation";

/**
 * En salongs egen sida: adress, kontakt och en väg in i bokningen.
 *
 * Sidan finns för att en salong ska gå att hitta och dela var för sig — en
 * kund som söker efter stadsdelen ska kunna landa direkt hos rätt salong i
 * stället för på en startsida hon måste navigera vidare från.
 */
const LocationPage: React.FC = () => {
  const { locationSlug } = useParams<{ locationSlug: string }>();
  const { profile, loading, error, reload } = useBrand();

  const location = profile.locations.find((item) => item.slug === locationSlug);

  // Profilen laddas efter första renderingen. Utan den här skillnaden skulle
  // sidan blinka till "hittades inte" innan svaret kommit.
  const stillLoading = loading;

  if (!location) {
    return (
      <PublicLayout>
        <section className="container mx-auto px-4 py-20 text-center">
          {stillLoading ? (
            <p className="text-base-content/70" role="status">
              Hämtar salongen…
            </p>
          ) : (
            <>
              <h1 className="font-display text-3xl font-semibold">
                {error ? "Salongen kunde inte hämtas" : "Salongen hittades inte"}
              </h1>
              <p className="mt-4 text-base-content/70">
                {error ? "Försök igen om en stund." : "Adressen kan ha ändrats. Se våra salonger på startsidan."}
              </p>
              {error && <button type="button" className="btn btn-outline mt-8 mr-3" onClick={() => void reload()}>Försök igen</button>}
              <Link to="/" className="btn btn-primary mt-8">
                Till startsidan
              </Link>
            </>
          )}
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="container mx-auto px-4 py-12 md:py-16">
        <h1 className="font-display text-3xl font-semibold md:text-4xl">
          {location.name}
        </h1>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
          {/* dt/dd måste vara direkta barn till dl:s div-barn. Ikonen låg
              tidigare i en extra div däremellan, vilket gjorde dt/dd till
              barnbarn och bröt definitionslistan — axe underkände både dl:en
              och varje dt/dd. Rutnätet ger samma utseende med rätt struktur. */}
          <dl className="space-y-5">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3">
              <MapPin className="row-span-2 mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
              <dt className="font-medium">Adress</dt>
              <dd className="text-base-content/70">
                {location.addressLine1}
                {location.addressLine2 && (
                  <>
                    <br />
                    {location.addressLine2}
                  </>
                )}
                <br />
                {location.postalCode} {location.city}
              </dd>
            </div>

            {location.contactPhone && (
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3">
                <Phone className="row-span-2 mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                <dt className="font-medium">Telefon</dt>
                <dd className="text-base-content/70">
                  <a className="link" href={`tel:${location.contactPhone}`}>
                    {location.contactPhone}
                  </a>
                </dd>
              </div>
            )}

            {location.contactEmail && (
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3">
                <Mail className="row-span-2 mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                <dt className="font-medium">E-post</dt>
                <dd className="text-base-content/70">
                  <a className="link" href={`mailto:${location.contactEmail}`}>
                    {location.contactEmail}
                  </a>
                </dd>
              </div>
            )}

            {location.visitInstructions && (
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3">
                <Clock className="row-span-2 mt-1 size-5 shrink-0 text-primary" aria-hidden="true" />
                <dt className="font-medium">Hitta hit</dt>
                <dd className="text-base-content/70">{location.visitInstructions}</dd>
              </div>
            )}
          </dl>

          <Link
            to={locationPath(location.slug, "boka")}
            className="btn btn-primary btn-lg w-full lg:w-auto"
          >
            Boka tid hos {location.name}
          </Link>
        </div>

        {profile.locations.length > 1 && (
          <nav aria-label="Andra salonger" className="mt-14 border-t border-base-300 pt-8">
            <h2 className="font-display text-xl font-semibold">Våra andra salonger</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {profile.locations
                .filter((item) => item.slug !== location.slug)
                .map((item) => (
                  <li key={item.id}>
                    <Link to={locationPath(item.slug)} className="btn btn-outline btn-sm">
                      {item.name}
                    </Link>
                  </li>
                ))}
            </ul>
          </nav>
        )}
      </section>
    </PublicLayout>
  );
};

export default LocationPage;
