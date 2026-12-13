import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./apiService";
import {
  getReceptionDay,
  searchReceptionCustomers,
  createReceptionCustomer,
  createReceptionBooking,
  setReceptionWorkflowStatus,
} from "./bookingAPI";

vi.mock("./apiService", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

describe("reception API contracts", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.post).mockReset();
    vi.mocked(api.put).mockReset();
  });

  it("searches and creates customers without submitting business scope", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });
    vi.mocked(api.post).mockResolvedValue({
      data: { id: "customer-1", firstName: "Kund", lastName: "Ett" },
    });

    await searchReceptionCustomers("Kund");
    await createReceptionCustomer({
      firstName: "Kund",
      lastName: "Ett",
      phoneNumber: "0701234567",
    });

    expect(api.get).toHaveBeenCalledWith(
      "/api/bookings/reception/customers",
      { params: { query: "Kund" } }
    );
    expect(api.post).toHaveBeenCalledWith(
      "/api/bookings/reception/customers",
      {
        firstName: "Kund",
        lastName: "Ett",
        phoneNumber: "0701234567",
      }
    );
  });

  it("submits only booking choices and never business scope", async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { id: "booking-1", source: "WalkIn" },
    });
    const request = {
      customerRecordId: "customer-1",
      serviceId: "service-1",
      employeeId: "employee-1",
      startTime: "2026-07-25T10:00:00",
      source: "WalkIn" as const,
    };

    await createReceptionBooking(request);

    expect(api.post).toHaveBeenCalledWith(
      "/api/bookings/reception/bookings",
      request
    );
    expect(api.post).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId: expect.anything(),
        organizationId: expect.anything(),
        locationId: expect.anything(),
      })
    );
  });

  it("requests one date without submitting business scope", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] });

    await getReceptionDay("2026-07-24");

    expect(api.get).toHaveBeenCalledWith("/api/bookings/reception/day", {
      params: { date: "2026-07-24" },
    });
  });

  it("submits only the desired workflow status for a booking target", async () => {
    vi.mocked(api.put).mockResolvedValue({
      data: { id: "booking-1", status: "Arrived" },
    });

    await setReceptionWorkflowStatus("booking-1", "Arrived");

    expect(api.put).toHaveBeenCalledWith(
      "/api/bookings/booking-1/workflow-status",
      { status: "Arrived" }
    );
  });
});
