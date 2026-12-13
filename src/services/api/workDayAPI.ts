import { api } from "./apiService";
import { generateWorkDaysUrl, getWorkDaysUrl } from "./apiUrl";
import type {
  GenerateWorkDaysRequest,
  ScheduledWorkDay,
  SetWorkDaysRequest,
} from "./types";

export const getWorkDays = async (
  employeeId: string,
  from: string,
  to: string
): Promise<ScheduledWorkDay[]> => {
  const { data } = await api.get<ScheduledWorkDay[]>(getWorkDaysUrl(employeeId), {
    params: { from, to },
  });
  return data;
};

export const setWorkDays = async (employeeId: string, request: SetWorkDaysRequest): Promise<void> => {
  await api.put(getWorkDaysUrl(employeeId), request);
};

export const generateWorkDays = async (employeeId: string, request: GenerateWorkDaysRequest): Promise<void> => {
  await api.post(generateWorkDaysUrl(employeeId), request);
};
