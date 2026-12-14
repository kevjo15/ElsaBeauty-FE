import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/services/api/apiService";

const chatStateMocks = vi.hoisted(() => ({
  setInitialUnreadCounts: vi.fn(),
  incrementUnread: vi.fn(),
  markConversationRead: vi.fn(),
  subscribeToConversationRead: vi.fn(() => () => undefined),
  getActiveConversationId: vi.fn(() => null),
}));

vi.mock("@/contexts/SignalRContext", () => ({
  useSignalR: () => ({ notificationHub: null, notificationStatus: "disconnected" }),
}));
vi.mock("@/contexts/ChatStateContext", () => ({
  useChatState: () => chatStateMocks,
}));
vi.mock("@/services/api/apiService", () => ({
  api: { get: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/utils/notifications", () => ({ playNotificationSound: vi.fn() }));

import { useNotifications } from "./useNotifications";

describe("useNotifications recovery", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    chatStateMocks.setInitialUnreadCounts.mockClear();
  });

  it("distinguishes API failure from an empty inbox and retries", async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValueOnce({ data: [] });
    const { result } = renderHook(() => useNotifications("user-1"));

    await waitFor(() => expect(result.current.error).toBe("Kunde inte hämta notifikationer."));
    expect(result.current.notifications).toEqual([]);

    await act(async () => {
      await result.current.retry();
    });

    expect(result.current.error).toBeUndefined();
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(chatStateMocks.setInitialUnreadCounts).toHaveBeenCalledWith({});
  });
});
