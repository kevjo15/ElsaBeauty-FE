import type { ScheduleDayValue } from "./ScheduleDayEditor";
import type { EmployeeSchedule, WorkDay } from "@/services/api/types";

const toTimeInput = (value: string | null | undefined, fallback: string) =>
  value ? value.slice(0, 5) : fallback;

/**
 * Bygger startvärdet för en dag.
 *
 * En dag som redan har tider öppnas som den är. En dag utan tider förifylls med
 * <b>mallens</b> tider för den veckodagen — det är därför det inte behövs någon
 * separat "dagmall att klistra in": mallen ni redan har är förslaget.
 *
 * Saknar mallen den veckodagen (en lördag som normalt är stängd) används en
 * vanlig arbetsdag som utgångspunkt, så att lägga till en extra öppetdag är ett
 * klick och en spara.
 */
export function buildDayValue(
  date: Date,
  workDay: WorkDay | null,
  template: EmployeeSchedule[]
): ScheduleDayValue {
  if (workDay) {
    return {
      active: true,
      startTime: toTimeInput(workDay.startTime, "09:00"),
      endTime: toTimeInput(workDay.endTime, "17:00"),
      breakEnabled: Boolean(workDay.breakStart && workDay.breakEnd),
      breakStart: toTimeInput(workDay.breakStart, "12:00"),
      breakEnd: toTimeInput(workDay.breakEnd, "13:00"),
    };
  }

  const fromTemplate = template.find((entry) => entry.dayOfWeek === date.getDay());

  return {
    // Dagen är inte en arbetsdag förrän någon säger det. Förslaget fyller bara
    // tiderna, det bockar inte i åt användaren.
    active: false,
    startTime: toTimeInput(fromTemplate?.startTime, "09:00"),
    endTime: toTimeInput(fromTemplate?.endTime, "17:00"),
    breakEnabled: false,
    breakStart: "12:00",
    breakEnd: "13:00",
  };
}
