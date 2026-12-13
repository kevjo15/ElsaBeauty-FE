import { ME_URL } from "./apiUrl";
import { api } from "./apiService";
import type { CustomerRecordLinkStatus } from "./types";

/**
 * ADR 0022: kopplar det inloggade kontot till klinikens kundpost. Klienten
 * pekar aldrig ut vilken post det gäller — servern matchar på kontots egen
 * bekräftade e-postadress.
 */
export async function getCustomerRecordLinkStatus(): Promise<CustomerRecordLinkStatus> {
  const response = await api.get<CustomerRecordLinkStatus>(`${ME_URL}/customer-record`);
  return response.data;
}

export async function linkCustomerRecord(): Promise<CustomerRecordLinkStatus> {
  const response = await api.post<CustomerRecordLinkStatus>(
    `${ME_URL}/customer-record/link`
  );
  return response.data;
}
