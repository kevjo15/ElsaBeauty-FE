import { loadStripe, type Stripe } from "@stripe/stripe-js";

const PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY?.trim();

/** True när Stripe är konfigurerat (publik nyckel satt). Styr om kort-steget visas. */
export const isStripeEnabled = !!PUBLISHABLE_KEY;

const byAccount = new Map<string, Promise<Stripe | null>>();

/**
 * ADR 0005: vid direct charges ligger betalningen på klinikens anslutna konto,
 * inte på plattformskontot. Stripe.js måste därför initieras mot samma konto —
 * annars letar den efter betalningen på fel ställe och betalformuläret laddar
 * aldrig. Kontots id är inte hemligt; det krävs på klienten i den här modellen.
 *
 * Instanserna memoiseras per konto: skriptet laddas en gång, men varje konto
 * behöver sin egen Stripe-instans.
 */
export function getStripeForAccount(
  connectedAccountId: string | null | undefined
): Promise<Stripe | null> | null {
  if (!PUBLISHABLE_KEY || !connectedAccountId) {
    return null;
  }

  const existing = byAccount.get(connectedAccountId);
  if (existing) {
    return existing;
  }

  const created = loadStripe(PUBLISHABLE_KEY, { stripeAccount: connectedAccountId });
  byAccount.set(connectedAccountId, created);
  return created;
}
