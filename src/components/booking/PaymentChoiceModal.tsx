import { useEffect, useId, useRef, useState } from "react";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { Wallet, MapPin } from "lucide-react";
import { getStripeForAccount } from "@/services/stripe";
import { createSetupIntent, createPaymentIntent } from "@/services/api";

/** Resultatet av betalvalet — skickas till bokningsskapandet. */
export interface PaymentChoiceResult {
  paymentMethodId?: string;
  setupIntentId?: string;
  paymentIntentId?: string;
}

interface PaymentChoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  serviceId: string;
  servicePrice: number;
  employeeId: string;
  startTime: string;
  endTime: string;
  /** Anropas när betalning/kort är klart. Föräldern skapar bokningen. */
  onComplete: (result: PaymentChoiceResult) => Promise<boolean>;
}

type Mode = "choice" | "online" | "onsite";

/** Kort-/betalformuläret — måste ligga inuti <Elements>. */
const StripeForm: React.FC<{
  intent: "pay" | "setup";
  submitLabel: string;
  onDone: (id: string, setupIntentId?: string) => Promise<boolean>;
  onBack: () => void;
  onBusyChange: (busy: boolean) => void;
  onError: (message: string | null) => void;
}> = ({ intent, submitLabel, onDone, onBack, onBusyChange, onError }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    onBusyChange(true);
    onError(null);

    const fail = (message: string) => {
      onError(message);
      setBusy(false);
      onBusyChange(false);
    };

    try {
      if (intent === "pay") {
        // Kort/wallets bekräftas inline; redirect-betalsätt kommer tillbaka till
        // /payment-return, som slutför bokningen från serverns PaymentIntent-data.
        const { error, paymentIntent } = await stripe.confirmPayment({
          elements,
          redirect: "if_required",
          confirmParams: {
            return_url: `${window.location.origin}/payment-return`,
          },
        });
        if (error) {
          fail(error.message || "Betalningen misslyckades.");
          return;
        }
        if (paymentIntent?.status !== "succeeded") {
          fail("Betalningen slutfördes inte.");
          return;
        }
        const completed = await onDone(paymentIntent.id);
        if (!completed) {
          fail("Betalningen gick igenom men bokningen kunde inte slutföras. Försök slutföra igen eller kontakta kliniken innan du betalar på nytt.");
          return;
        }
      } else {
        const { error, setupIntent } = await stripe.confirmSetup({
          elements,
          redirect: "if_required",
        });
        if (error) {
          fail(error.message || "Kortet kunde inte sparas.");
          return;
        }
        const pm =
          typeof setupIntent?.payment_method === "string"
            ? setupIntent.payment_method
            : setupIntent?.payment_method?.id;
        if (!pm || setupIntent?.status !== "succeeded" || !setupIntent.id) {
          fail("Kortet kunde inte sparas. Försök igen.");
          return;
        }
        const completed = await onDone(pm, setupIntent.id);
        if (!completed) {
          fail("Kortet sparades men bokningen kunde inte slutföras. Försök igen.");
          return;
        }
      }
    } catch {
      fail(
        intent === "pay"
          ? "Betalningen kunde inte bekräftas. Försök igen."
          : "Kortet kunde inte sparas. Försök igen."
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-4" aria-busy={busy}>
      <PaymentElement />
      <div className="modal-action flex-col items-stretch sm:flex-row sm:items-center">
        <button type="button" className="btn btn-ghost w-full sm:w-auto" onClick={onBack} disabled={busy}>
          Tillbaka
        </button>
        <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={!stripe || busy}>
          {busy && <span className="loading loading-spinner loading-xs" aria-hidden="true" />}
          {busy ? "Arbetar..." : submitLabel}
        </button>
      </div>
    </form>
  );
};

/**
 * Betalvalsteg vid bokning: kunden väljer att betala hela beloppet online,
 * eller på plats (spara kort för no-show). Visas bara när Stripe är konfigurerat.
 */
const PaymentChoiceModal: React.FC<PaymentChoiceModalProps> = ({
  isOpen,
  onClose,
  serviceId,
  servicePrice,
  employeeId,
  startTime,
  endTime,
  onComplete,
}) => {
  const [mode, setMode] = useState<Mode>("choice");
  const [clientSecret, setClientSecret] = useState<string | null>(null);

  // ADR 0005: betalningen ligger på klinikens anslutna konto, så Stripe.js
  // måste initieras mot just det kontot.
  const [connectedAccountId, setConnectedAccountId] = useState<string | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const firstChoiceRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const busy = loading || submitting;

  useEffect(() => {
    if (!isOpen) return;

    const dialog = dialogRef.current;
    if (!dialog) return;
    const returnFocusTo = document.activeElement as HTMLElement | null;

    if (!dialog.open) {
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }
    firstChoiceRef.current?.focus();

    return () => {
      if (dialog.open) {
        if (typeof dialog.close === "function") dialog.close();
        else dialog.removeAttribute("open");
      }
      returnFocusTo?.focus();
    };
  }, [isOpen]);

  const reset = () => {
    setMode("choice");
    setClientSecret(null);
    setConnectedAccountId(null);
    setAmount(null);
    setSubmitting(false);
    setError(null);
  };
  const close = () => {
    if (busy) return;
    reset();
    onClose();
  };

  const startOnlinePayment = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await createPaymentIntent(serviceId, employeeId, startTime, endTime);
      setClientSecret(res.clientSecret);
      setConnectedAccountId(res.connectedAccountId);
      setAmount(res.amount);
      setMode("online");
    } catch {
      setError("Kunde inte förbereda betalningen. Försök igen.");
    } finally {
      setLoading(false);
    }
  };

  const startOnSite = async () => {
    setLoading(true);
    setError(null);
    try {
      const intent = await createSetupIntent();
      setClientSecret(intent.clientSecret);
      setConnectedAccountId(intent.connectedAccountId);
      setMode("onsite");
    } catch {
      setError("Kunde inte förbereda kortbetalning. Försök igen.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby={titleId}
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="modal-box">
        <h2 id={titleId} className="font-bold text-lg">Hur vill du betala?</h2>

        {error && (
          <p role="alert" className="alert alert-error mt-4 text-sm">
            {error}
          </p>
        )}

        {mode === "choice" && (
          <div className="mt-4 space-y-3">
            <button
              ref={firstChoiceRef}
              className="btn btn-primary w-full justify-start gap-3"
              onClick={startOnlinePayment}
              disabled={loading}
            >
              <Wallet className="h-5 w-5" />
              Betala online nu ({servicePrice} kr)
            </button>
            <button
              className="btn btn-outline w-full justify-start gap-3"
              onClick={startOnSite}
              disabled={loading}
            >
              <MapPin className="h-5 w-5 text-primary" />
              Betala på plats (spara kort)
            </button>

            <p className="text-xs text-base-content/70">
              Vid "betala på plats" sparas ett kort och debiteras endast vid
              utebliven tid, enligt våra villkor.
            </p>

            {loading && (
              <div role="status" className="pt-2 text-center">
                <span className="loading loading-spinner loading-sm" aria-hidden="true" />
                <span className="sr-only">Förbereder betalning...</span>
              </div>
            )}
            <div className="modal-action">
              <button className="btn btn-ghost" onClick={close} disabled={loading}>
                Avbryt
              </button>
            </div>
          </div>
        )}

        {mode === "online" && clientSecret && (
          <>
            <p className="py-2 text-sm text-base-content/70">
              Du betalar {amount} kr nu.
            </p>
            <Elements
              stripe={getStripeForAccount(connectedAccountId)}
              options={{ clientSecret, locale: "sv" }}
            >
              <StripeForm
                intent="pay"
                submitLabel={`Betala ${amount} kr`}
                onDone={async (pi) => {
                  const completed = await onComplete({ paymentIntentId: pi });
                  if (completed) reset();
                  return completed;
                }}
                onBack={reset}
                onBusyChange={setSubmitting}
                onError={setError}
              />
            </Elements>
          </>
        )}

        {mode === "onsite" && clientSecret && (
          <>
            <p className="py-2 text-sm text-base-content/70">
              Inget dras nu — du betalar på plats. Kortet används bara om du
              uteblir från besöket, enligt våra villkor.
            </p>
            <Elements
              stripe={getStripeForAccount(connectedAccountId)}
              options={{ clientSecret, locale: "sv" }}
            >
              <StripeForm
                intent="setup"
                submitLabel="Spara kort & boka"
                onDone={async (pm, setupIntentId) => {
                  const completed = await onComplete({ paymentMethodId: pm, setupIntentId });
                  if (completed) reset();
                  return completed;
                }}
                onBack={reset}
                onBusyChange={setSubmitting}
                onError={setError}
              />
            </Elements>
          </>
        )}
      </div>
      <div className="modal-backdrop bg-black/30" onClick={close} aria-hidden="true" />
    </dialog>
  );
};

export default PaymentChoiceModal;
