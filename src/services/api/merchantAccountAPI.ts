import { ORGANIZATION_ADMIN_URL } from "./apiUrl";
import { api } from "./apiService";
import type { MerchantAccountStatus, MerchantOnboardingLink } from "./types";

const PAYMENTS_URL = `${ORGANIZATION_ADMIN_URL}/payments`;

/**
 * ADR 0005: klinikens egna Stripe-koppling. Servern äger hela bedömningen —
 * klienten skickar aldrig konto-id och avgör aldrig om betalning är påslagen.
 */
export async function getMerchantAccountStatus(): Promise<MerchantAccountStatus> {
  const response = await api.get<MerchantAccountStatus>(PAYMENTS_URL);
  return response.data;
}

/**
 * Startar kopplingen. Ett avbrutet försök återupptas mot samma konto —
 * varje anrop ger bara en ny, kortlivad registreringslänk.
 */
export async function connectMerchantAccount(): Promise<MerchantOnboardingLink> {
  const response = await api.post<MerchantOnboardingLink>(`${PAYMENTS_URL}/connect`);
  return response.data;
}

/** Läser om Stripes bedömning, t.ex. när kliniken kommer tillbaka från Stripe. */
export async function refreshMerchantAccountStatus(): Promise<MerchantAccountStatus> {
  const response = await api.post<MerchantAccountStatus>(`${PAYMENTS_URL}/refresh`);
  return response.data;
}
