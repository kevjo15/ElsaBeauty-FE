import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./apiService";
import { getAllServices } from "./serviceAPI";
import { getCategoriesWithServices } from "./categoriesAPI";
import { getEmployees } from "./userAPI";
import {
  assignEmployee,
  getAllBookings,
  getAvailableTimeSlots,
  getBookingById,
  getMyAssignedBookings,
  getMyBookings,
} from "./bookingAPI";

vi.mock("./apiService", () => ({
  api: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

describe("fail-visible API contracts", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.put).mockReset();
  });

  it("preserves successful empty reads without converting rejected reads", async () => {
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: [] })
      .mockRejectedValueOnce(new Error("categories unavailable"))
      .mockRejectedValueOnce(new Error("employees forbidden"))
      .mockRejectedValueOnce(new Error("bookings unavailable"))
      .mockRejectedValueOnce(new Error("assigned unavailable"))
      .mockRejectedValueOnce(new Error("all bookings unavailable"))
      .mockRejectedValueOnce(new Error("availability unavailable"));

    await expect(getAllServices()).resolves.toEqual([]);
    await expect(getCategoriesWithServices()).rejects.toThrow("categories unavailable");
    await expect(getEmployees()).rejects.toThrow("employees forbidden");
    await expect(getMyBookings()).rejects.toThrow("bookings unavailable");
    await expect(getMyAssignedBookings()).rejects.toThrow("assigned unavailable");
    await expect(getAllBookings()).rejects.toThrow("all bookings unavailable");
    await expect(
      getAvailableTimeSlots("service-1", "employee-1", "2026-08-10")
    ).rejects.toThrow("availability unavailable");
  });

  it("returns not-found only for an authoritative 404", async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } })
      .mockRejectedValueOnce({ isAxiosError: true, response: { status: 500 } });

    await expect(getBookingById("missing")).resolves.toBeNull();
    await expect(getBookingById("broken")).rejects.toMatchObject({
      response: { status: 500 },
    });
  });

  it("rejects assignment failure instead of returning a false success value", async () => {
    vi.mocked(api.put).mockRejectedValueOnce(new Error("assignment failed"));

    await expect(assignEmployee("booking-1", "employee-1")).rejects.toThrow(
      "assignment failed"
    );
  });
});
