import { PUBLIC_ORGANIZATION_PROFILE_URL } from "./apiUrl";
import { api } from "./apiService";
import type { PublicOrganizationProfile } from "./types";

export async function getPublicOrganizationProfile(): Promise<PublicOrganizationProfile> {
  const response = await api.get<PublicOrganizationProfile>(
    PUBLIC_ORGANIZATION_PROFILE_URL
  );
  return response.data;
}
