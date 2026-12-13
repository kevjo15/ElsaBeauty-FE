import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationType } from "@/services/api/types";

const notificationMocks = vi.hoisted(() => ({
  markAllAsRead: vi.fn(),
  clearAll: vi.fn(),
  retry: vi.fn(),
  error: undefined as string | undefined,
  connectionStatus: "connected" as "disconnected" | "connecting" | "connected" | "reconnecting",
}));

vi.mock("@/hooks/useNotifications", () => ({
  useNotifications: () => ({
    notifications: [
      {
        id: "notification-1",
        title: "Ny bokning",
        message: "Du har en ny bokning",
        type: NotificationType.BookingConfirmation,
        isRead: false,
        createdAt: new Date().toISOString(),
      },
    ],
    unreadCount: 1,
    loading: false,
    error: notificationMocks.error,
    connectionStatus: notificationMocks.connectionStatus,
    freshIds: new Set<string>(),
    retry: notificationMocks.retry,
    markAsRead: vi.fn(),
    markAllAsRead: notificationMocks.markAllAsRead,
    clearAllFreshIds: vi.fn(),
    clearAll: notificationMocks.clearAll,
  }),
}));
vi.mock("@/services/api/authContext", () => ({
  useAuth: () => ({ user: { role: "Customer" } }),
}));

import NotificationCenter from "./NotificationCenter";

describe("NotificationCenter disclosure", () => {
  beforeEach(() => {
    notificationMocks.error = undefined;
    notificationMocks.connectionStatus = "connected";
    notificationMocks.retry.mockClear();
  });

  it("names controls, exposes a region and restores trigger focus on Escape", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <NotificationCenter userId="customer-1" />
      </MemoryRouter>
    );
    const trigger = screen.getByRole("button", {
      name: "Öppna notifikationer, 1 olästa",
    });

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("region", { name: "Notifikationer" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Markera alla notiser och meddelanden som lästa",
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Rensa alla notifikationer" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Alla" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await user.keyboard("{Escape}");
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("distinguishes notification failure from empty and exposes reconnect state", async () => {
    notificationMocks.error = "Kunde inte hämta notifikationer.";
    notificationMocks.connectionStatus = "reconnecting";
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <NotificationCenter userId="customer-1" />
      </MemoryRouter>
    );

    await user.click(
      screen.getByRole("button", { name: "Öppna notifikationer, 1 olästa" })
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Återansluter notifikationer"
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Kunde inte hämta notifikationer."
    );
    expect(screen.queryByText("Inga notifikationer")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Försök igen" }));
    expect(notificationMocks.retry).toHaveBeenCalledTimes(1);
  });
});
