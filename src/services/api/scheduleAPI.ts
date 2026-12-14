import { api } from "./apiService";
import { getScheduleUrl } from "./apiUrl";
import type { EmployeeSchedule } from "./types";

export async function getEmployeeSchedule(employeeId: string): Promise<EmployeeSchedule[]> {
  const response = await api.get<EmployeeSchedule[]>(getScheduleUrl(employeeId));
  return response.data ?? [];
}

export async function setEmployeeSchedule(
  employeeId: string,
  schedule: EmployeeSchedule[]
): Promise<void> {
  await api.put(getScheduleUrl(employeeId), schedule);
}
