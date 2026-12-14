import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const paymentMocks = vi.hoisted(() => ({
  createPaymentIntent: vi.fn(),
  createSetupIntent: vi.fn(),
  getStripeForAccount: vi.fn(() => Promise.resolve(null)),
  confirmPayment: vi.fn(),
  confirmSetup: vi.fn(),
}));

vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PaymentElement: () => <div>Stripe betalningsfält</div>,
  useStripe: () => ({
    confirmPayment: paymentMocks.confirmPayment,
    confirmSetup: paymentMocks.confirmSetup,
  }),
  useElements: () => ({ id: "elements" }),
}));
// ADR 0005: Stripe.js binds till klinikens anslutna konto, så mocken tar
// emot konto-id:t precis som den riktiga gör.
vi.mock("@/services/stripe", () => ({
  getStripeForAccount: paymentMocks.getStripeForAccount,
}));
vi.mock("@/services/api", () => ({
  createPaymentIntent: paymentMocks.createPaymentIntent,
  createSetupIntent: paymentMocks.createSetupIntent,
}));

import PaymentChoiceModal from "./PaymentChoiceModal";

const defaultProps = {
  serviceId: "service-1",
  servicePrice: 950,
  employeeId: "employee-1",
  startTime: "2026-07-25T10:00:00Z",
  endTime: "2026-07-25T11:00:00Z",
};

const PaymentHarness = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Öppna betalning</button>
      <PaymentChoiceModal
        {...defaultProps}
        isOpen={open}
        onClose={() => setOpen(false)}
        onComplete={async () => {
          setOpen(false);
          return true;
        }}
      />
    </>
  );
};

describe("PaymentChoiceModal", () => {
  beforeEach(() => {
    paymentMocks.createPaymentIntent.mockReset();
    paymentMocks.createSetupIntent.mockReset();
    paymentMocks.confirmPayment.mockReset();
    paymentMocks.confirmSetup.mockReset();
  });

  it("labels the modal, focuses the first choice and returns focus on Escape", async () => {
    const user = userEvent.setup();
    render(<PaymentHarness />);
    const trigger = screen.getByRole("button", { name: "Öppna betalning" });

    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Hur vill du betala?" });
    expect(screen.getByRole("button", { name: "Betala online nu (950 kr)" })).toHaveFocus();

    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("keeps intent preparation failures in the modal", async () => {
    paymentMocks.createPaymentIntent.mockRejectedValue(new Error("network"));
    const user = userEvent.setup();
    render(
      <PaymentChoiceModal
        {...defaultProps}
        isOpen
        onClose={() => undefined}
        onComplete={async () => true}
      />
    );

    await user.click(screen.getByRole("button", { name: "Betala online nu (950 kr)" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kunde inte förbereda betalningen. Försök igen."
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("blocks Escape and backdrop dismissal while intent creation is active", async () => {
    let resolveIntent: ((value: { clientSecret: string; amount: number }) => void) | undefined;
    paymentMocks.createPaymentIntent.mockReturnValue(
      new Promise((resolve) => {
        resolveIntent = resolve;
      })
    );
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { container } = render(
      <PaymentChoiceModal
        {...defaultProps}
        isOpen
        onClose={onClose}
        onComplete={async () => true}
      />
    );

    await user.click(screen.getByRole("button", { name: "Betala online nu (950 kr)" }));
    expect(screen.getByRole("status")).toHaveTextContent("Förbereder betalning...");

    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { cancelable: true })
    );
    fireEvent.click(container.querySelector(".modal-backdrop")!);
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      resolveIntent?.({ clientSecret: "secret", amount: 950 });
    });
    expect(await screen.findByRole("button", { name: "Betala 950 kr" })).toBeEnabled();
  });

  it("announces Stripe confirmation failure and allows a retry", async () => {
    paymentMocks.createPaymentIntent.mockResolvedValue({
      connectedAccountId: "acct_test_clinic",
      clientSecret: "secret",
      amount: 950,
    });
    paymentMocks.confirmPayment.mockResolvedValue({
      error: { message: "Kortet nekades." },
    });
    const user = userEvent.setup();
    render(
      <PaymentChoiceModal
        {...defaultProps}
        isOpen
        onClose={() => undefined}
        onComplete={async () => true}
      />
    );

    await user.click(screen.getByRole("button", { name: "Betala online nu (950 kr)" }));
    await user.click(await screen.findByRole("button", { name: "Betala 950 kr" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Kortet nekades.");
    expect(screen.getByRole("button", { name: "Betala 950 kr" })).toBeEnabled();
  });

  it("passes the succeeded PaymentIntent to booking creation", async () => {
    paymentMocks.createPaymentIntent.mockResolvedValue({
      connectedAccountId: "acct_test_clinic",
      clientSecret: "secret",
      amount: 950,
    });
    paymentMocks.confirmPayment.mockResolvedValue({
      paymentIntent: { id: "pi_123", status: "succeeded" },
    });
    const onComplete = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(
      <PaymentChoiceModal
        {...defaultProps}
        isOpen
        onClose={() => undefined}
        onComplete={onComplete}
      />
    );

    await user.click(screen.getByRole("button", { name: "Betala online nu (950 kr)" }));
    await user.click(await screen.findByRole("button", { name: "Betala 950 kr" }));

    await waitFor(() =>
      expect(onComplete).toHaveBeenCalledWith({ paymentIntentId: "pi_123" })
    );
    expect(screen.getByRole("button", { name: "Betala online nu (950 kr)" })).toBeInTheDocument();
    expect(screen.queryByText("Stripe betalningsfält")).not.toBeInTheDocument();
  });

  it("keeps a succeeded payment visible when booking finalization fails", async () => {
    paymentMocks.createPaymentIntent.mockResolvedValue({
      connectedAccountId: "acct_test_clinic",
      clientSecret: "secret",
      amount: 950,
    });
    paymentMocks.confirmPayment.mockResolvedValue({
      paymentIntent: { id: "pi_needs_reconcile", status: "succeeded" },
    });
    const onComplete = vi.fn().mockResolvedValue(false);
    const user = userEvent.setup();
    render(
      <PaymentChoiceModal
        {...defaultProps}
        isOpen
        onClose={() => undefined}
        onComplete={onComplete}
      />
    );

    await user.click(screen.getByRole("button", { name: "Betala online nu (950 kr)" }));
    await user.click(await screen.findByRole("button", { name: "Betala 950 kr" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Betalningen gick igenom men bokningen kunde inte slutföras"
    );
    expect(screen.getByText("Stripe betalningsfält")).toBeInTheDocument();
  });

  it("saves the no-show card before completing an onsite booking", async () => {
    paymentMocks.createSetupIntent.mockResolvedValue({ clientSecret: "setup-secret", connectedAccountId: "acct_test_clinic" });
    paymentMocks.confirmSetup.mockResolvedValue({
      setupIntent: { id: "seti_verified", status: "succeeded", payment_method: "pm_123" },
    });
    const onComplete = vi.fn().mockResolvedValue(true);
    const user = userEvent.setup();
    render(
      <PaymentChoiceModal
        {...defaultProps}
        isOpen
        onClose={() => undefined}
        onComplete={onComplete}
      />
    );

    await user.click(screen.getByRole("button", { name: "Betala på plats (spara kort)" }));
    expect(await screen.findByText("Inget dras nu", { exact: false })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Spara kort & boka" }));

    await waitFor(() =>
      expect(onComplete).toHaveBeenCalledWith({ paymentMethodId: "pm_123", setupIntentId: "seti_verified" })
    );
  });
});
