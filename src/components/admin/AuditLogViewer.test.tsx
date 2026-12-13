import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuditLogEntry, AuditLogPage } from "@/services/api/types";

const apiMocks = vi.hoisted(() => ({ getAuditLog: vi.fn() }));

vi.mock("@/services/api/organizationAdministrationAPI", () => ({
  getAuditLog: apiMocks.getAuditLog,
}));

import AuditLogViewer from "./AuditLogViewer";

const entry = (overrides: Partial<AuditLogEntry> = {}): AuditLogEntry => ({
  id: "event-1",
  action: "booking.cancelled",
  targetType: "Booking",
  targetId: "booking-1",
  outcome: "Success",
  actorType: "User",
  actorId: "user-1",
  occurredAtUtc: "2026-08-14T08:30:00Z",
  metadata: null,
  ...overrides,
});

const page = (overrides: Partial<AuditLogPage> = {}): AuditLogPage => ({
  entries: [entry()],
  totalCount: 1,
  page: 1,
  pageSize: 25,
  ...overrides,
});

describe("AuditLogViewer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.getAuditLog.mockResolvedValue(page());
  });

  it("shows what happened in words the clinic uses", async () => {
    render(<AuditLogViewer />);

    expect(await screen.findByText("Bokning avbokad")).toBeInTheDocument();
    expect(screen.getByText("Genomfört")).toBeInTheDocument();
    expect(screen.getByText("Inloggad person")).toBeInTheDocument();
  });

  /**
   * En händelse vi inte har hunnit döpa får aldrig försvinna ur loggen — då
   * hade loggen ljugit om vad som hänt.
   */
  it("keeps an event we have no wording for", async () => {
    apiMocks.getAuditLog.mockResolvedValue(
      page({ entries: [entry({ action: "something.brand_new" })] })
    );

    render(<AuditLogViewer />);

    expect(await screen.findByText("something.brand_new")).toBeInTheDocument();
  });

  /**
   * Datumfälten är dagar, loggen är tidpunkter. Hela den valda dagen ska med,
   * annars saknas händelser sent på dagen.
   */
  it("asks for the whole chosen day", async () => {
    const user = userEvent.setup();
    render(<AuditLogViewer />);
    await screen.findByText("Bokning avbokad");

    await user.type(screen.getByLabelText("Från och med"), "2026-08-14");

    await waitFor(() => {
      const query = apiMocks.getAuditLog.mock.calls.at(-1)?.[0];
      expect(query.from).toBe(new Date("2026-08-14T00:00:00").toISOString().slice(0, 19));
    });
  });

  it("goes back to the first page when the filter changes", async () => {
    const user = userEvent.setup();
    apiMocks.getAuditLog.mockResolvedValue(
      page({ entries: [entry()], totalCount: 60, page: 1 })
    );
    render(<AuditLogViewer />);
    await screen.findByText("Bokning avbokad");

    await user.click(screen.getByRole("button", { name: "Nästa" }));
    await waitFor(() =>
      expect(apiMocks.getAuditLog.mock.calls.at(-1)?.[0].page).toBe(2)
    );

    await user.selectOptions(screen.getByLabelText("Händelse"), "booking.created");

    await waitFor(() => {
      const query = apiMocks.getAuditLog.mock.calls.at(-1)?.[0];
      expect(query).toMatchObject({ action: "booking.created", page: 1 });
    });
  });

  it("says so plainly when the log cannot be read", async () => {
    apiMocks.getAuditLog.mockRejectedValue(new Error("nej"));

    render(<AuditLogViewer />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kunde inte hämta händelseloggen."
    );
  });

  it("shows the details the server recorded with the event", async () => {
    apiMocks.getAuditLog.mockResolvedValue(
      page({
        entries: [
          entry({ action: "report.exported", metadata: '{"format":"csv","rows":12}' }),
        ],
      })
    );

    render(<AuditLogViewer />);

    // Rubriken finns även som val i filtret, så raden söks i tabellen.
    const table = await screen.findByRole("table");
    expect(within(table).getByText("Rapport exporterad")).toBeInTheDocument();
    expect(within(table).getByText(/format: csv · rows: 12/)).toBeInTheDocument();
  });
});
