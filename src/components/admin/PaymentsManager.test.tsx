import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const paymentMocks = vi.hoisted(() => ({
  getMerchantAccountStatus: vi.fn(),
  connectMerchantAccount: vi.fn(),
  refreshMerchantAccountStatus: vi.fn(),
  navigateToExternalUrl: vi.fn(),
}));

vi.mock("@/services/browserNavigation", () => ({
  navigateToExternalUrl: paymentMocks.navigateToExternalUrl,
}));

vi.mock("@/services/api/merchantAccountAPI", () => ({
  getMerchantAccountStatus: paymentMocks.getMerchantAccountStatus,
  connectMerchantAccount: paymentMocks.connectMerchantAccount,
  refreshMerchantAccountStatus: paymentMocks.refreshMerchantAccountStatus,
}));

import PaymentsManager from "./PaymentsManager";

const status = (overrides: Partial<Record<string, unknown>> = {}) => ({
  isConnected: false,
  canAcceptPayments: false,
  awaitingStripeReview: false,
  payoutsEnabled: false,
  isDisabled: false,
  dashboardUrl: null,
  ...overrides,
});

describe("connecting the clinic's own Stripe account", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/admin/betalningar");
    paymentMocks.connectMerchantAccount.mockResolvedValue({
      onboardingUrl: "https://connect.stripe.test/setup",
    });
    paymentMocks.refreshMerchantAccountStatus.mockResolvedValue(status());
  });

  it("offers the connection and sends the clinic to Stripe", async () => {
    const user = userEvent.setup();
    paymentMocks.getMerchantAccountStatus.mockResolvedValue(status());

    render(<PaymentsManager />);

    await user.click(await screen.findByRole("button", { name: "Koppla Stripe" }));

    await waitFor(() =>
      expect(paymentMocks.navigateToExternalUrl).toHaveBeenCalledWith(
        "https://connect.stripe.test/setup"
      )
    );
    // Uppgifterna lämnas hos Stripe — vår sida frågar aldrig efter dem.
    expect(screen.queryByLabelText(/bankkonto/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/organisationsnummer/i)).not.toBeInTheDocument();
  });

  it("says payments are still off while Stripe is reviewing", async () => {
    paymentMocks.getMerchantAccountStatus.mockResolvedValue(
      status({ isConnected: true, awaitingStripeReview: true })
    );

    render(<PaymentsManager />);

    expect(await screen.findByText(/Stripe granskar dem/i)).toBeVisible();
    // Ingen får tro att betalningar är påslagna innan Stripe sagt ja.
    expect(screen.queryByText(/ni tar emot betalningar online/i)).not.toBeInTheDocument();
  });

  it("shows the clinic's own Stripe dashboard once payments are live", async () => {
    paymentMocks.getMerchantAccountStatus.mockResolvedValue(
      status({
        isConnected: true,
        canAcceptPayments: true,
        payoutsEnabled: true,
        dashboardUrl: "https://dashboard.stripe.com/",
      })
    );

    render(<PaymentsManager />);

    expect(await screen.findByText(/ni tar emot betalningar online/i)).toBeVisible();
    const dashboard = screen.getByRole("link", { name: /Öppna Stripe/i });
    expect(dashboard).toHaveAttribute("href", "https://dashboard.stripe.com/");
  });

  it("reads the verdict from Stripe when the clinic returns from onboarding", async () => {
    window.history.replaceState({}, "", "/admin/betalningar?klart=1");
    paymentMocks.refreshMerchantAccountStatus.mockResolvedValue(
      status({ isConnected: true, canAcceptPayments: true })
    );

    render(<PaymentsManager />);

    // Stripe säger inget om utfallet i adressen, så statusen måste läsas av.
    await waitFor(() =>
      expect(paymentMocks.refreshMerchantAccountStatus).toHaveBeenCalledTimes(1)
    );
    expect(paymentMocks.getMerchantAccountStatus).not.toHaveBeenCalled();
    expect(await screen.findByText(/ni tar emot betalningar online/i)).toBeVisible();

    // Returparametern städas bort så en omladdning inte upprepar anropet.
    expect(window.location.search).toBe("");
  });
});
