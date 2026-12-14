import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const linkMocks = vi.hoisted(() => ({
  getCustomerRecordLinkStatus: vi.fn(),
  linkCustomerRecord: vi.fn(),
}));

vi.mock("@/services/api/customerRecordAPI", () => ({
  getCustomerRecordLinkStatus: linkMocks.getCustomerRecordLinkStatus,
  linkCustomerRecord: linkMocks.linkCustomerRecord,
}));

import LinkPreviousBookingsCard from "./LinkPreviousBookingsCard";

const status = (overrides: Partial<Record<string, boolean>> = {}) => ({
  isLinked: false,
  canLink: false,
  requiresClinicAssistance: false,
  requiresConfirmedEmail: false,
  ...overrides,
});

describe("linking previous guest bookings to an account", () => {
  beforeEach(() => {
    linkMocks.linkCustomerRecord.mockResolvedValue(status({ isLinked: true }));
  });

  it("offers the link and refreshes the list once the server confirms it", async () => {
    const user = userEvent.setup();
    const onLinked = vi.fn();
    linkMocks.getCustomerRecordLinkStatus.mockResolvedValue(status({ canLink: true }));

    render(<LinkPreviousBookingsCard onLinked={onLinked} />);

    await user.click(
      await screen.findByRole("button", { name: "Hämta mina tidigare besök" })
    );

    await waitFor(() => expect(linkMocks.linkCustomerRecord).toHaveBeenCalledTimes(1));
    expect(onLinked).toHaveBeenCalledTimes(1);
    // Kortet försvinner när kopplingen är gjord.
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Hämta mina tidigare besök" })
      ).not.toBeInTheDocument()
    );
  });

  it("refers ambiguous records to the clinic instead of offering a merge", async () => {
    linkMocks.getCustomerRecordLinkStatus.mockResolvedValue(
      status({ requiresClinicAssistance: true })
    );

    render(<LinkPreviousBookingsCard onLinked={vi.fn()} />);

    expect(await screen.findByText(/Kontakta oss/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Hämta mina tidigare besök" })
    ).not.toBeInTheDocument();
    expect(linkMocks.linkCustomerRecord).not.toHaveBeenCalled();
  });

  it("stays invisible when there is nothing to link or the account is already linked", async () => {
    linkMocks.getCustomerRecordLinkStatus.mockResolvedValue(status());
    const { container, rerender } = render(<LinkPreviousBookingsCard onLinked={vi.fn()} />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());

    linkMocks.getCustomerRecordLinkStatus.mockResolvedValue(status({ isLinked: true }));
    rerender(<LinkPreviousBookingsCard onLinked={vi.fn()} />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("keeps the page usable when the status call fails", async () => {
    linkMocks.getCustomerRecordLinkStatus.mockRejectedValue(new Error("offline"));

    const { container } = render(<LinkPreviousBookingsCard onLinked={vi.fn()} />);

    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
