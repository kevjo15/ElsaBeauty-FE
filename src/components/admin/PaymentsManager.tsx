import React, { useCallback, useEffect, useState } from "react";
import { CreditCard, ExternalLink, RefreshCw } from "lucide-react";
import {
  connectMerchantAccount,
  getMerchantAccountStatus,
  refreshMerchantAccountStatus,
} from "@/services/api/merchantAccountAPI";
import { getApiErrorMessage } from "@/services/api/apiError";
import { navigateToExternalUrl } from "@/services/browserNavigation";
import type { MerchantAccountStatus } from "@/services/api/types";

/**
 * ADR 0005: kliniken kopplar sitt eget Stripe-konto. Vi visar bara vad servern
 * säger — gränssnittet avgör aldrig självt om betalningar är påslagna, och
 * bank- och ägaruppgifter passerar aldrig den här sidan.
 */
const PaymentsManager: React.FC = () => {
  const [status, setStatus] = useState<MerchantAccountStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (fromStripe: boolean) => {
    setError(null);
    try {
      setStatus(fromStripe
        ? await refreshMerchantAccountStatus()
        : await getMerchantAccountStatus());
    } catch (caught: unknown) {
      setError(getApiErrorMessage(caught, "Kunde inte hämta betalningsstatus."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Stripe skickar tillbaka hit efter registreringen och säger inget om
    // utfallet i adressen — statusen måste läsas från Stripe.
    const params = new URLSearchParams(window.location.search);
    const returnedFromStripe = params.has("klart") || params.has("fornya");
    if (returnedFromStripe) {
      window.history.replaceState({}, "", window.location.pathname);
    }

    void load(returnedFromStripe);
  }, [load]);

  const handleConnect = async () => {
    setWorking(true);
    setError(null);
    try {
      const link = await connectMerchantAccount();
      navigateToExternalUrl(link.onboardingUrl);
    } catch (caught: unknown) {
      setError(getApiErrorMessage(caught, "Kunde inte starta kopplingen till Stripe."));
      setWorking(false);
    }
  };

  const handleRefresh = async () => {
    setWorking(true);
    await load(true);
    setWorking(false);
  };

  if (loading) {
    return (
      <p role="status" className="text-base-content/70">
        <span aria-hidden="true" className="loading loading-spinner mr-2" />
        Hämtar betalningsstatus...
      </p>
    );
  }

  return (
    <section aria-labelledby="payments-heading" className="card bg-base-100 shadow-sm">
      <div className="card-body gap-4">
        <h2 id="payments-heading" className="card-title text-xl">
          <CreditCard className="h-5 w-5 text-primary" aria-hidden="true" />
          Ta betalt online
        </h2>

        {error && (
          <p role="alert" className="alert alert-error text-sm">
            {error}
          </p>
        )}

        {!status?.isConnected && (
          <>
            <p className="text-sm text-base-content/70">
              Koppla ert Stripe-konto för att kunna ta emot betalningar online.
              Ni fyller i företagsuppgifter och bankkonto hos Stripe — de
              uppgifterna lämnas aldrig till oss. Pengarna går direkt till er.
            </p>
            <div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void handleConnect()}
                disabled={working}
              >
                {working ? "Öppnar Stripe..." : "Koppla Stripe"}
              </button>
            </div>
          </>
        )}

        {status?.isConnected && !status.canAcceptPayments && (
          <>
            <p className="text-sm text-base-content/70">
              {status.awaitingStripeReview
                ? "Era uppgifter är inlämnade och Stripe granskar dem. Det kan ta en stund. Betalningar slås på automatiskt när Stripe är klara."
                : "Kopplingen är påbörjad men inte klar. Fortsätt hos Stripe för att kunna ta emot betalningar."}
            </p>
            <div className="flex flex-wrap gap-3">
              {!status.awaitingStripeReview && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void handleConnect()}
                  disabled={working}
                >
                  Fortsätt hos Stripe
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => void handleRefresh()}
                disabled={working}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Kontrollera igen
              </button>
            </div>
          </>
        )}

        {status?.canAcceptPayments && (
          <>
            <p role="status" className="alert alert-success text-sm">
              Klart — ni tar emot betalningar online.
            </p>
            <p className="text-sm text-base-content/70">
              {status.payoutsEnabled
                ? "Utbetalningar till ert bankkonto är påslagna."
                : "Betalningar fungerar, men Stripe har ännu inte slagit på utbetalningar till ert bankkonto."}
            </p>
            {status.dashboardUrl && (
              <div>
                <a
                  className="btn btn-outline"
                  href={status.dashboardUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Öppna Stripe för intäkter och utbetalningar
                </a>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default PaymentsManager;
