import {
  ORGANIZATION_AUDIT_URL,
  ORGANIZATION_LOCATIONS_URL,
  ORGANIZATION_LOGO_URL,
  ORGANIZATION_PROFILE_URL,
  ORGANIZATION_STAFF_URL,
  ORGANIZATION_STAFF_INVITATIONS_URL,
  getLocationReadinessUrl,
  getLocationStaffMembershipUrl,
  getManagedLocationUrl,
} from "./apiUrl";
import { api } from "./apiService";
import type {
  AuditLogPage,
  AuditLogQuery,
  InviteStaffRequest,
  LocationProfileInput,
  LocationReadiness,
  ManagedLocation,
  OrganizationStaffMember,
  OrganizationProfile,
  StaffInvitationResult,
} from "./types";

export async function getManagedLocations(): Promise<ManagedLocation[]> {
  const response = await api.get<ManagedLocation[]>(ORGANIZATION_LOCATIONS_URL);
  return response.data ?? [];
}

export async function createManagedLocation(
  request: LocationProfileInput
): Promise<ManagedLocation> {
  const response = await api.post<ManagedLocation>(ORGANIZATION_LOCATIONS_URL, request);
  return response.data;
}

export async function updateManagedLocation(
  locationId: string,
  request: LocationProfileInput & { isPublic: boolean }
): Promise<ManagedLocation> {
  const response = await api.put<ManagedLocation>(
    getManagedLocationUrl(locationId),
    request
  );
  return response.data;
}

/**
 * Klinikens egen händelselogg. Servern avgör vad som får läsas och antecknar
 * själv varje läsning — vi skickar bara filtren vidare.
 */
export async function getAuditLog(query: AuditLogQuery = {}): Promise<AuditLogPage> {
  const params = new URLSearchParams();
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.action) params.set("action", query.action);
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));

  const search = params.toString();
  const response = await api.get<AuditLogPage>(
    search ? `${ORGANIZATION_AUDIT_URL}?${search}` : ORGANIZATION_AUDIT_URL
  );
  return response.data;
}

export async function getOrganizationProfile(): Promise<OrganizationProfile> {
  const response = await api.get<OrganizationProfile>(ORGANIZATION_PROFILE_URL);
  return response.data;
}

/**
 * Färgerna ingår inte. Ägarbeslut 2026-08-16: varumärkets palett hör till den
 * design studion levererar, medan loggan är klinikens egen. Fälten togs ur
 * kontraktet i backend också, så de kan inte sättas förbi gränssnittet.
 */
export async function updateOrganizationProfile(
  request: Omit<
    OrganizationProfile,
    "slug" | "logoUrl" | "primaryColor" | "accentColor"
  >
): Promise<OrganizationProfile> {
  const response = await api.put<OrganizationProfile>(
    ORGANIZATION_PROFILE_URL,
    request
  );
  return response.data;
}

export async function uploadOrganizationLogo(file: File): Promise<OrganizationProfile> {
  const body = new FormData();
  body.append("file", file);
  const response = await api.post<OrganizationProfile>(ORGANIZATION_LOGO_URL, body);
  return response.data;
}

export async function getOrganizationStaff(): Promise<OrganizationStaffMember[]> {
  const response = await api.get<OrganizationStaffMember[]>(ORGANIZATION_STAFF_URL);
  return response.data ?? [];
}

export async function inviteOrganizationStaff(
  request: InviteStaffRequest
): Promise<StaffInvitationResult> {
  const response = await api.post<StaffInvitationResult>(
    ORGANIZATION_STAFF_INVITATIONS_URL,
    request
  );
  return response.data;
}

export async function getLocationReadiness(
  locationId: string
): Promise<LocationReadiness> {
  const response = await api.get<LocationReadiness>(getLocationReadinessUrl(locationId));
  return response.data;
}

export async function setEmployeeLocationAssignment(
  locationId: string,
  userId: string,
  isAssigned: boolean
): Promise<void> {
  const url = getLocationStaffMembershipUrl(locationId, userId);
  if (isAssigned) {
    await api.put(url);
  } else {
    await api.delete(url);
  }
}
