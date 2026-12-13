import React from "react";
import { Link } from "react-router-dom";
import { Mail, MapPin, Phone } from "lucide-react";
import Logo from "@/components/Logo";
import { useBrand } from "@/contexts/BrandContext";

const Footer: React.FC = () => {
  const { profile } = useBrand();
  return (
    <footer
      id="contact"
      aria-label="Kontakt och företagsinformation"
      className="bg-base-100 border-t border-base-300/60"
    >
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 gap-6 py-6 text-sm text-base-content md:grid-cols-3">
          {/* Brand/intro */}
          <div>
            <Logo markSize={24} />
            <p className="mt-2 text-base-content/70 max-w-sm">
              Boka behandlingar och hantera dina tider online.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <span className="rounded-full p-1.5 bg-primary/10 text-primary ring-1 ring-primary/20">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </span>
              {profile.locations.length === 1 ? "Besöksadress" : "Våra platser"}
            </h2>
            {profile.locations.length > 0 ? (
              <div className="space-y-3">
                {profile.locations.map((location) => (
                  <address key={location.id} className="not-italic">
                    {profile.locations.length > 1 && <p className="font-medium">{location.name}</p>}
                    <p>{location.addressLine1}</p>
                    {location.addressLine2 && <p>{location.addressLine2}</p>}
                    <p>{location.postalCode} {location.city}</p>
                  </address>
                ))}
              </div>
            ) : (
              <p className="text-base-content/70">Ingen publik besöksadress ännu.</p>
            )}
          </div>

          <div>
            <h2 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary/80" aria-hidden="true" />
              Kontakt
            </h2>
            <div className="space-y-2">
              {profile.contactEmail && (
                <a className="flex items-center gap-2 link link-hover" href={`mailto:${profile.contactEmail}`}>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  {profile.contactEmail}
                </a>
              )}
              {profile.contactPhone && (
                <a className="flex items-center gap-2 link link-hover" href={`tel:${profile.contactPhone}`}>
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  {profile.contactPhone}
                </a>
              )}
              {!profile.contactEmail && !profile.contactPhone && (
                <p className="text-base-content/70">Kontaktuppgifter kommer snart.</p>
              )}
            </div>
          </div>
        </div>

        {/* Bottom line thinner */}
        <div className="py-2 border-t border-base-300/60 flex flex-col sm:flex-row items-center justify-center gap-x-4 gap-y-1 text-center text-xs text-base-content/70">
          <span>
            © {new Date().getFullYear()} {profile.name}. Alla rättigheter förbehållna.
          </span>
          <span className="flex items-center gap-3">
            <Link to="/privacy" className="link link-hover">
              Integritetspolicy
            </Link>
            <Link to="/terms" className="link link-hover">
              Användarvillkor
            </Link>
          </span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
