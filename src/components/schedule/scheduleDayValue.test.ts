import { describe, expect, it } from "vitest";
import { buildDayValue } from "./scheduleDayValue";
import type { EmployeeSchedule } from "@/services/api/types";

const template: EmployeeSchedule[] = [
  // 2 = tisdag
  { dayOfWeek: 2, startTime: "10:00:00", endTime: "16:00:00" },
];

describe("what a day starts as when you open it", () => {
  /**
   * Skälet till att det inte behövs någon separat "dagmall att klistra in":
   * veckomallen ni redan har är förslaget.
   */
  it("suggests the template hours for that weekday", () => {
    const tuesday = new Date(2026, 8, 8);
    expect(tuesday.getDay()).toBe(2);

    const value = buildDayValue(tuesday, null, template);

    expect(value.startTime).toBe("10:00");
    expect(value.endTime).toBe("16:00");
  });

  /**
   * Förslaget fyller tiderna men bockar inte i åt användaren — annars skulle ett
   * klick för att titta på en dag göra den till en arbetsdag.
   */
  it("does not make the day a working day on its own", () => {
    const value = buildDayValue(new Date(2026, 8, 8), null, template);

    expect(value.active).toBe(false);
  });

  /**
   * En lördag som mallen inte täcker ska ändå gå att lägga till med ett klick
   * och en spara.
   */
  it("falls back to ordinary hours for a weekday the template does not cover", () => {
    const saturday = new Date(2026, 8, 12);
    expect(saturday.getDay()).toBe(6);

    const value = buildDayValue(saturday, null, template);

    expect(value.startTime).toBe("09:00");
    expect(value.endTime).toBe("17:00");
  });

  it("opens an existing day exactly as it was saved", () => {
    const value = buildDayValue(
      new Date(2026, 8, 8),
      {
        date: "2026-09-08",
        startTime: "11:30:00",
        endTime: "15:45:00",
        breakStart: "13:00:00",
        breakEnd: "13:30:00",
      },
      template
    );

    expect(value).toMatchObject({
      active: true,
      startTime: "11:30",
      endTime: "15:45",
      breakEnabled: true,
      breakStart: "13:00",
      breakEnd: "13:30",
    });
  });

  it("does not invent a break for a day saved without one", () => {
    const value = buildDayValue(
      new Date(2026, 8, 8),
      { date: "2026-09-08", startTime: "09:00:00", endTime: "17:00:00" },
      template
    );

    expect(value.breakEnabled).toBe(false);
  });
});
