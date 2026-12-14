import { api } from "./apiService";
import { getEligibilityServiceUrl, getEligibilityUrl } from "./apiUrl";

export async function getEmployeeEligibility(employeeId: string): Promise<string[]> {
  const response = await api.get<string[]>(getEligibilityUrl(employeeId));
  return response.data ?? [];
}

export async function grantEmployeeService(
  employeeId: string,
  serviceId: string
): Promise<void> {
  await api.put(getEligibilityServiceUrl(employeeId, serviceId));
}

export async function revokeEmployeeService(
  employeeId: string,
  serviceId: string
): Promise<void> {
  await api.delete(getEligibilityServiceUrl(employeeId, serviceId));
}
