import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const returnMocks = vi.hoisted(() => ({ finalizePaymentBooking: vi.fn() }));

vi.mock("@/services/api", () => returnMocks);
vi.mock("@/services/api/authContext", () => ({
  useAuth: () => ({ user: { id: "customer-1" } }),
}));
vi.mock("@/components/layout/main-layout", () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

import PaymentReturnPage from "./PaymentReturnPage";
import { getPaymentReturnFailureState } from "./paymentReturnState";

const renderReturn = (entry: string) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/payment-return" element={<PaymentReturnPage />} />
        <Route
          path="/booking-confirmation/:bookingId"
          element={<div>Bokningsbekräftelse</div>}
        />
      </Routes>
    </MemoryRouter>
  );

describe("PaymentReturnPage", () => {
  beforeEach(() => returnMocks.finalizePaymentBooking.mockReset());

  it("finalizes a valid redirect and replaces it with booking confirmation", async () => {
    returnMocks.finalizePaymentBooking.mockResolvedValue({ id: "booking-1" });
    renderReturn("/payment-return?payment_intent=pi_123&redirect_status=succeeded");

    expect(screen.getByRole("status")).toHaveTextContent("Slutför din bokning...");
    expect(screen.getByRole("heading", { level: 1, name: "Betalningsstatus" })).toBeInTheDocument();
    expect(await screen.findByText("Bokningsbekräftelse")).toBeInTheDocument();
    expect(returnMocks.finalizePaymentBooking).toHaveBeenCalledWith("pi_123");
  });

  it("rejects an invalid return without calling finalization", async () => {
    renderReturn("/payment-return?redirect_status=failed");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Betalningen genomfördes inte. Inget har dragits"
    );
    expect(returnMocks.finalizePaymentBooking).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Försök igen" })).toHaveAttribute(
      "href",
      "/bookings"
    );
  });

  it("maps conflict to the idempotent already-finalized outcome", () => {
    expect(
      getPaymentReturnFailureState({ response: { status: 409 } })
    ).toEqual({ kind: "already-booked" });
  });

  it("preserves the backend message for a finalization failure", () => {
    expect(
      getPaymentReturnFailureState({
        response: {
          status: 400,
          data: { error: "Betalningen väntar fortfarande." },
        },
      })
    ).toEqual({
      kind: "failed",
      message: "Betalningen väntar fortfarande.",
    });
  });
});
