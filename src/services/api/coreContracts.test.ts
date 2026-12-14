import { beforeEach, describe, expect, it, vi } from "vitest";
import { notificationTypeLabel } from "@/hooks/useNotifications";
import {
  CREATE_PAYMENT_INTENT_URL,
  FINALIZE_PAYMENT_URL,
  GET_AVAILABLE_SLOTS_URL,
} from "./apiUrl";
import { api } from "./apiService";
import { finalizePaymentBooking, getAvailableTimeSlots } from "./bookingAPI";
import { createPaymentIntent } from "./paymentAPI";
import { NotificationType } from "./types";

vi.mock("./apiService", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe("verified core backend contracts", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.post).mockReset();
  });

  it("keeps every backend notification enum value numerically compatible", () => {
    expect(NotificationType.BookingReminder).toBe(0);
    expect(NotificationType.BookingConfirmation).toBe(1);
    expect(NotificationType.BookingCancellation).toBe(2);
    expect(NotificationType.BookingUpdated).toBe(3);
    expect(NotificationType.MessageReceived).toBe(4);
    expect(NotificationType.NoShowFeeCharged).toBe(5);
    expect(NotificationType.PaymentFailed).toBe(6);

    expect(notificationTypeLabel(NotificationType.NoShowFeeCharged)).toBe(
      "Uteblivandeavgift debiterad"
    );
    expect(notificationTypeLabel(NotificationType.PaymentFailed)).toBe(
      "Betalning misslyckades"
    );
  });

  it("keeps slot dates separate and requests the booking's own salon", async () => {
    const selected = { startTime: "2026-08-10T10:00:00", endTime: "2026-08-10T10:30:00", isAvailable: true };
    vi.mocked(api.get).mockResolvedValue({ data: [
      { date: "2026-08-10", availableSlots: [selected, { ...selected, startTime: "2026-08-10T11:00:00", isAvailable: false }] },
      { date: "2026-08-11", availableSlots: [{ ...selected, startTime: "2026-08-11T10:00:00" }] },
    ] });
    expect(await getAvailableTimeSlots("service", "employee", "2026-08-10", "filialen")).toEqual([selected]);
    expect(api.get).toHaveBeenCalledWith(GET_AVAILABLE_SLOTS_URL, {
      params: { serviceId: "service", employeeId: "employee", date: "2026-08-10" },
      headers: { "X-Booking-Location": "filialen" },
    });
  });

  it("uses the exact availability query and flattens only available slots", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: [
        {
          date: "2026-08-10T00:00:00",
          availableSlots: [
            {
              startTime: "2026-08-10T10:00:00",
              endTime: "2026-08-10T11:00:00",
              isAvailable: true,
            },
            {
              startTime: "2026-08-10T11:00:00",
              endTime: "2026-08-10T12:00:00",
              isAvailable: false,
            },
          ],
        },
      ],
    });

    const result = await getAvailableTimeSlots(
      "service-1",
      "employee-1",
      "2026-08-10"
    );

    expect(api.get).toHaveBeenCalledWith(GET_AVAILABLE_SLOTS_URL, {
      params: {
        serviceId: "service-1",
        employeeId: "employee-1",
        date: "2026-08-10",
      },
    });
    expect(result).toEqual([
      {
        startTime: "2026-08-10T10:00:00",
        endTime: "2026-08-10T11:00:00",
        isAvailable: true,
      },
    ]);
  });

  it("keeps PaymentIntent creation and booking finalization payloads exact", async () => {
    vi.mocked(api.post)
      .mockResolvedValueOnce({ data: { clientSecret: "secret", amount: 950 } })
      .mockResolvedValueOnce({ data: { id: "booking-1" } });

    const intent = await createPaymentIntent(
      "service-1",
      "employee-1",
      "2026-08-10T10:00:00",
      "2026-08-10T11:00:00"
    );
    const booking = await finalizePaymentBooking("pi_123");

    expect(api.post).toHaveBeenNthCalledWith(1, CREATE_PAYMENT_INTENT_URL, {
      serviceId: "service-1",
      employeeId: "employee-1",
      startTime: "2026-08-10T10:00:00",
      endTime: "2026-08-10T11:00:00",
    });
    expect(api.post).toHaveBeenNthCalledWith(2, FINALIZE_PAYMENT_URL, {
      paymentIntentId: "pi_123",
    });
    expect(intent).toEqual({ clientSecret: "secret", amount: 950 });
    expect(booking).toEqual({ id: "booking-1" });
  });
});
