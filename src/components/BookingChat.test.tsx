import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const chatMocks = vi.hoisted(() => ({
  sendMessage: vi.fn(),
  retryHistory: vi.fn(),
  markConversationAsRead: vi.fn(),
  startTyping: vi.fn(),
  stopTyping: vi.fn(),
  result: {} as Record<string, unknown>,
}));

vi.mock("@/hooks/useSignalRChat", () => ({
  useSignalRChat: () => chatMocks.result,
}));
vi.mock("@/services/api/authContext", () => ({
  useAuth: () => ({ user: { id: "customer-1", firstName: "Kund" } }),
}));
vi.mock("@/contexts/ChatStateContext", () => ({
  useChatState: () => ({ markConversationRead: vi.fn() }),
}));
vi.mock("@/services/api/serviceAPI", () => ({
  getAllServices: vi.fn().mockResolvedValue([]),
}));

import BookingChat from "./BookingChat";

const booking = {
  id: "booking-1",
  userId: "customer-1",
  serviceId: "service-1",
  startTime: "2099-08-10T10:00:00Z",
  endTime: "2099-08-10T11:00:00Z",
  conversationId: "conversation-1",
  employeeName: "Ada Lovelace",
  serviceName: "Ansiktsbehandling",
};

const renderChat = () =>
  render(
    <MemoryRouter>
      <BookingChat booking={booking} />
    </MemoryRouter>
  );

describe("BookingChat recovery UI", () => {
  beforeEach(() => {
    chatMocks.sendMessage.mockReset().mockResolvedValue(true);
    chatMocks.retryHistory.mockReset();
    chatMocks.result = {
      messages: [],
      sendMessage: chatMocks.sendMessage,
      retryHistory: chatMocks.retryHistory,
      markConversationAsRead: chatMocks.markConversationAsRead,
      startTyping: chatMocks.startTyping,
      stopTyping: chatMocks.stopTyping,
      isOtherUserTyping: false,
      status: "connected",
      isChatOpen: true,
      isLoadingHistory: false,
      isSending: false,
      historyError: undefined,
      sendError: undefined,
      connectionError: undefined,
    };
  });

  it("keeps the draft when transport confirmation fails", async () => {
    chatMocks.sendMessage.mockResolvedValueOnce(false);
    const user = userEvent.setup();
    renderChat();
    const input = screen.getByRole("textbox", { name: "Meddelande" });

    await user.type(input, "Viktigt meddelande");
    await user.click(screen.getByRole("button", { name: "Skicka" }));

    await waitFor(() => expect(chatMocks.sendMessage).toHaveBeenCalledWith("Viktigt meddelande"));
    expect(input).toHaveValue("Viktigt meddelande");
  });

  it("clears the draft only after confirmed success", async () => {
    const user = userEvent.setup();
    renderChat();
    const input = screen.getByRole("textbox", { name: "Meddelande" });

    await user.type(input, "Hej");
    await user.click(screen.getByRole("button", { name: "Skicka" }));

    await waitFor(() => expect(input).toHaveValue(""));
  });

  it("announces offline fallback and exposes history retry", async () => {
    chatMocks.result = {
      ...chatMocks.result,
      status: "disconnected",
      historyError: "Kunde inte hämta chatthistoriken.",
    };
    const user = userEvent.setup();
    renderChat();

    expect(
      screen.getByRole("status", {
        name: "Offline. Meddelanden skickas via reservanslutning.",
      })
    ).toHaveTextContent("Offline");
    expect(screen.getByText(/Realtidsanslutningen är offline/)).toHaveTextContent(
      "skickas via reservanslutning"
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Kunde inte hämta chatthistoriken."
    );
    await user.click(screen.getByRole("button", { name: "Försök igen" }));
    expect(chatMocks.retryHistory).toHaveBeenCalledTimes(1);
  });
});
