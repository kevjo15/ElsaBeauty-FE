import { describe, expect, it } from "vitest";
import { toApiTime, toTimeInput, validateWorkInterval } from "./scheduleValidation";

const valid = {
  startTime: "09:00",
  endTime: "17:00",
  breakEnabled: false,
  breakStart: "12:00",
  breakEnd: "13:00",
};

describe("scheduleValidation", () => {
  it("accepts a work interval without a break", () => {
    expect(validateWorkInterval(valid)).toBeNull();
  });

  it("requires a break to be ordered and strictly inside the work interval", () => {
    expect(validateWorkInterval({ ...valid, breakEnabled: true })).toBeNull();
    expect(
      validateWorkInterval({ ...valid, breakEnabled: true, breakStart: "09:00" })
    ).toContain("helt inom");
    expect(
      validateWorkInterval({ ...valid, breakEnabled: true, breakEnd: "17:00" })
    ).toContain("helt inom");
    expect(
      validateWorkInterval({
        ...valid,
        breakEnabled: true,
        breakStart: "13:00",
        breakEnd: "12:00",
      })
    ).toContain("efter starttiden");
  });

  it("rejects reverse, equal and out-of-day time values", () => {
    expect(validateWorkInterval({ ...valid, startTime: "17:00", endTime: "09:00" })).toBeTruthy();
    expect(validateWorkInterval({ ...valid, startTime: "09:00", endTime: "09:00" })).toBeTruthy();
    expect(validateWorkInterval({ ...valid, endTime: "24:00" })).toBeTruthy();
  });

  it("normalizes API time strings without changing their contract", () => {
    expect(toTimeInput("09:30:00", "08:00")).toBe("09:30");
    expect(toTimeInput(null, "08:00")).toBe("08:00");
    expect(toApiTime("09:30")).toBe("09:30:00");
  });
});
