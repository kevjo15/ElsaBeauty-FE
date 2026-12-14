import React, { useCallback, useEffect, useState } from "react";
import { Link2 } from "lucide-react";
import {
  getCustomerRecordLinkStatus,
  linkCustomerRecord,
} from "@/services/api/customerRecordAPI";
import { getApiErrorMessage } from "@/services/api/apiError";
import type { CustomerRecordLinkStatus } from "@/services/api/types";

interface LinkPreviousBookingsCardProps {
  /** Körs efter en lyckad koppling så bokningslistan kan hämtas om. */
  onLinked: () => void;
}

/**
 * ADR 0022: erbjuder kunden att koppla tidigare besök som bokats utan konto.
 * Kortet visas bara när servern säger att en entydig koppling är möjlig — vi
 * påstår aldrig något om vad kliniken har registrerat.
 */
const LinkPreviousBookingsCard: React.FC<LinkPreviousBookingsCardProps> = ({ onLinked }) => {
  const [status, setStatus] = useState<CustomerRecordLinkStatus | null>(null);
  const [linking, setLinking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await getCustomerRecordLinkStatus());
    } catch {
      // Ett misslyckat statusanrop är inget kunden behöver agera på — kortet
      // uteblir helt enkelt och bokningslistan fungerar som vanligt.
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleLink = async () => {
    setLinking(true);
    setError(null);
    try {
      setStatus(await linkCustomerRecord());
      onLinked();
    } catch (caught: unknown) {
      setError(
        getApiErrorMessage(
          caught,
          "Vi kunde inte hämta dina tidigare bokningar just nu. Försök igen."
        )
      );
    } finally {
      setLinking(false);
    }
  };

  if (!status || status.isLinked) {
    return null;
  }

  if (!status.canLink && !status.requiresClinicAssistance) {
    return null;
  }

  return (
    <section
      aria-labelledby="link-previous-bookings-heading"
      className="mb-6 card border border-primary/20 bg-primary/5"
    >
      <div className="card-body gap-3">
        <h2
          id="link-previous-bookings-heading"
          className="card-title text-base"
        >
          <Link2 className="h-5 w-5 text-primary" aria-hidden="true" />
          Har du bokat hos oss utan konto?
        </h2>

        {status.requiresClinicAssistance ? (
          <p className="text-sm text-base-content/70">
            Vi hittade flera uppgifter med din e-postadress. Kontakta oss så
            hjälper vi dig att samla dina besök på ditt konto.
          </p>
        ) : (
          <>
            <p className="text-sm text-base-content/70">
              Vi känner igen din e-postadress. Hämta dina tidigare besök hit så
              samlas allt på ett ställe.
            </p>
            {error && (
              <p role="alert" className="text-sm text-error">
                {error}
              </p>
            )}
            <div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void handleLink()}
                disabled={linking}
              >
                {linking ? (
                  <>
                    <span aria-hidden="true" className="loading loading-spinner mr-2" />
                    Hämtar...
                  </>
                ) : (
                  "Hämta mina tidigare besök"
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default LinkPreviousBookingsCard;
