import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HubConnectionState } from "@microsoft/signalr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChatStateProvider, useChatState } from "@/contexts/ChatStateContext";

const signalRMocks = vi.hoisted(() => ({
  status: "connected" as "disconnected" | "connecting" | "connected" | "reconnecting",
  hub: {
    state: "Connected",
    on: vi.fn(),
    off: vi.fn(),
    invoke: vi.fn().mockResolvedValue(undefined),
  },
}));

const chatApiMocks = vi.hoisted(() => ({
  fetchConversationMessages: vi.fn().mockResolvedValue([]),
  sendMessageHttp: vi.fn(),
  toChatMessage: vi.fn((value: unknown) => value),
}));

const notificationMocks = vi.hoisted(() => ({
  requestNotificationPermission: vi.fn().mockResolvedValue(undefined),
  showNotification: vi.fn(),
  playNotificationSound: vi.fn(),
}));

const readStateMocks = vi.hoisted(() => ({
  currentUserIdRef: { current: "user-1" },
  requestBulkReadFallback: vi.fn(),
  queueReadUpdate: vi.fn(),
  applyConversationReadBatch: vi.fn(),
  markConversationAsRead: vi.fn(),
}));

vi.mock("@/contexts/SignalRContext", () => ({
  useSignalR: () => ({
    chatHub: signalRMocks.hub,
    chatStatus: signalRMocks.status,
  }),
}));
vi.mock("@/services/api/chatAPI", () => chatApiMocks);
vi.mock("@/utils/notifications", () => notificationMocks);
vi.mock("@/hooks/useConversationReadState", () => ({
  useConversationReadState: () => readStateMocks,
}));

import { useSignalRChat } from "./useSignalRChat";

const ChatHarness = () => {
  useSignalRChat({
    conversationId: "conversation-1",
    currentUserId: "user-1",
    bookingId: "booking-1",
  });
  return null;
};

const RecoveryHarness = () => {
  const chat = useSignalRChat({
    conversationId: "conversation-1",
    currentUserId: "user-1",
    bookingId: "booking-1",
  });
  return (
    <>
      <button type="button" onClick={() => void chat.sendMessage("Hej")}>Skicka test</button>
      <button type="button" onClick={chat.retryHistory}>Försök igen</button>
      {chat.historyError && <p>{chat.historyError}</p>}
      {chat.sendError && <p>{chat.sendError}</p>}
      <p>Meddelanden {chat.messages.length}</p>
    </>
  );
};

const UnreadControl = () => {
  const { incrementUnread, unreadCounts } = useChatState();
  return (
    <button type="button" onClick={() => incrementUnread("conversation-2")}>
      Unread {unreadCounts["conversation-2"] ?? 0}
    </button>
  );
};

describe("useSignalRChat handler lifecycle", () => {
  beforeEach(() => {
    signalRMocks.status = "connected";
    signalRMocks.hub.state = HubConnectionState.Connected;
    signalRMocks.hub.on.mockClear();
    signalRMocks.hub.off.mockClear();
    signalRMocks.hub.invoke.mockReset().mockResolvedValue(undefined);
    chatApiMocks.fetchConversationMessages.mockReset().mockResolvedValue([]);
    chatApiMocks.sendMessageHttp.mockReset().mockResolvedValue(undefined);
    notificationMocks.requestNotificationPermission.mockResolvedValue(undefined);
  });

  it("does not churn hub handlers when unrelated unread state changes", async () => {
    signalRMocks.hub.state = HubConnectionState.Connected;
    const user = userEvent.setup();
    const { unmount } = render(
      <ChatStateProvider>
        <ChatHarness />
        <UnreadControl />
      </ChatStateProvider>
    );

    await waitFor(() => expect(chatApiMocks.fetchConversationMessages).toHaveBeenCalledTimes(1));
    expect(signalRMocks.hub.on).toHaveBeenCalledTimes(4);
    expect(signalRMocks.hub.off).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Unread 0" }));

    expect(screen.getByRole("button", { name: "Unread 1" })).toBeInTheDocument();
    expect(signalRMocks.hub.on).toHaveBeenCalledTimes(4);
    expect(signalRMocks.hub.off).not.toHaveBeenCalled();

    unmount();
    expect(signalRMocks.hub.off).toHaveBeenCalledTimes(4);
  });

  it("uses the HTTP transport while disconnected and reports confirmed success", async () => {
    signalRMocks.status = "disconnected";
    signalRMocks.hub.state = HubConnectionState.Disconnected;
    const user = userEvent.setup();
    render(
      <ChatStateProvider>
        <RecoveryHarness />
      </ChatStateProvider>
    );

    await user.click(screen.getByRole("button", { name: "Skicka test" }));

    expect(chatApiMocks.sendMessageHttp).toHaveBeenCalledWith("conversation-1", {
      senderId: "user-1",
      content: "Hej",
    });
    expect(screen.queryByText(/Meddelandet kunde inte skickas/)).not.toBeInTheDocument();
  });

  it("does not replay an ambiguous failed hub send and exposes retry-safe failure", async () => {
    signalRMocks.hub.invoke.mockImplementation((method: string) =>
      method === "SendMessage"
        ? Promise.reject(new Error("connection lost"))
        : Promise.resolve(undefined)
    );
    const user = userEvent.setup();
    render(
      <ChatStateProvider>
        <RecoveryHarness />
      </ChatStateProvider>
    );

    await user.click(screen.getByRole("button", { name: "Skicka test" }));

    expect(await screen.findByText(/Texten finns kvar/)).toBeInTheDocument();
    expect(chatApiMocks.sendMessageHttp).not.toHaveBeenCalled();
  });

  it("retries failed history without presenting it as an empty conversation", async () => {
    chatApiMocks.fetchConversationMessages
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValueOnce([
        {
          id: "message-1",
          conversationId: "conversation-1",
          senderId: "user-2",
          content: "Hej",
          sentAt: "2026-08-10T10:00:00Z",
        },
      ]);
    const user = userEvent.setup();
    render(
      <ChatStateProvider>
        <RecoveryHarness />
      </ChatStateProvider>
    );

    expect(await screen.findByText("Kunde inte hämta chatthistoriken.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Försök igen" }));

    expect(await screen.findByText("Meddelanden 1")).toBeInTheDocument();
    expect(screen.queryByText("Kunde inte hämta chatthistoriken.")).not.toBeInTheDocument();
  });
});
