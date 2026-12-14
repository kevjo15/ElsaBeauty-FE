import {
  BUSINESS_CONTEXT_LOCATION_URL,
  BUSINESS_CONTEXT_LOCATIONS_URL,
  BUSINESS_CONTEXT_URL,
} from "./apiUrl";
import { api } from "./apiService";
import type { BusinessContext, BusinessLocationOption } from "./types";

const isNamedScope = (value: unknown): value is { id: string; name: string; slug: string } => {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    typeof item.slug === "string"
  );
};

const isNullableString = (value: unknown): value is string | null =>
  value === null || typeof value === "string";

export const isBusinessContext = (value: unknown): value is BusinessContext => {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (!isNamedScope(item.tenant) || !isNamedScope(item.organization)) return false;
  if (!isNamedScope(item.location)) return false;
  if (typeof (item.location as Record<string, unknown>).timeZoneId !== "string") return false;
  if (!item.memberships || typeof item.memberships !== "object") return false;
  const memberships = item.memberships as Record<string, unknown>;
  return (
    isNullableString(memberships.tenantRole) &&
    isNullableString(memberships.organizationRole) &&
    isNullableString(memberships.locationRole)
  );
};

export async function getBusinessContext(): Promise<BusinessContext> {
  const response = await api.get<BusinessContext>(BUSINESS_CONTEXT_URL);
  if (!isBusinessContext(response.data)) {
    throw new Error("Invalid business-context response.");
  }
  return response.data;
}

const isBusinessLocationOption = (value: unknown): value is BusinessLocationOption => {
  if (!isNamedScope(value)) return false;
  return typeof (value as Record<string, unknown>).timeZoneId === "string";
};

export async function getBusinessLocations(): Promise<BusinessLocationOption[]> {
  const response = await api.get<BusinessLocationOption[]>(
    BUSINESS_CONTEXT_LOCATIONS_URL
  );
  if (!Array.isArray(response.data) || !response.data.every(isBusinessLocationOption)) {
    throw new Error("Invalid business-location response.");
  }
  return response.data;
}

export async function selectBusinessLocation(locationId: string): Promise<void> {
  if (!locationId) throw new Error("A location ID is required.");
  await api.put(BUSINESS_CONTEXT_LOCATION_URL, { locationId });
}
