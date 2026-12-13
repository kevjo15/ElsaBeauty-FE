import { api } from "./apiService";
import { getAbsenceUrl, getAbsencesUrl } from "./apiUrl";
import type { EmployeeAbsence, SetEmployeeAbsenceRequest } from "./types";

export async function getEmployeeAbsences(employeeId: string): Promise<EmployeeAbsence[]> {
  const response = await api.get<EmployeeAbsence[]>(getAbsencesUrl(employeeId));
  return response.data ?? [];
}

export async function setEmployeeAbsence(
  employeeId: string,
  request: SetEmployeeAbsenceRequest
): Promise<void> {
  await api.post(getAbsencesUrl(employeeId), request);
}

export async function removeEmployeeAbsence(
  employeeId: string,
  absenceId: string
): Promise<void> {
  await api.delete(getAbsenceUrl(employeeId, absenceId));
}
