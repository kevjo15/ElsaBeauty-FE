import { beforeEach, describe, expect, it, vi } from "vitest";

const axiosMocks = vi.hoisted(() => ({
  post: vi.fn(),
  isAxiosError: vi.fn(),
}));

vi.mock("axios", () => ({
  default: {
    post: axiosMocks.post,
    isAxiosError: axiosMocks.isAxiosError,
  },
}));
vi.mock("./apiService", () => ({
  api: { post: vi.fn() },
  refreshAccessToken: vi.fn(),
}));
vi.mock("./tokenStore", () => ({
  setAccessToken: vi.fn(),
  clearAccessToken: vi.fn(),
  getAccessToken: vi.fn(),
}));

import { loginUser, loginWithGoogle, registerUser } from "./authService";

describe("authentication service customer-safe fallbacks", () => {
  beforeEach(() => {
    axiosMocks.post.mockReset();
    axiosMocks.isAxiosError.mockReset();
    axiosMocks.isAxiosError.mockReturnValue(true);
  });

  it.each([
    [
      "registration",
      () =>
        registerUser({
          firstName: "Anna",
          lastName: "Andersson",
          email: "anna@example.com",
          phoneNumber: "+46701234567",
          password: "Password123!",
          confirmPassword: "Password123!",
        }),
      "Registreringen misslyckades. Försök igen.",
    ],
    ["password login", () => loginUser("anna@example.com", "Password123!"), "Inloggningen misslyckades. Försök igen."],
    ["Google login", () => loginWithGoogle("credential"), "Google-inloggningen misslyckades. Försök igen."],
  ])("uses a Swedish fallback for %s network/shape failure", async (_label, action, message) => {
    axiosMocks.post.mockRejectedValue({ message: "Network Error" });

    await expect(action()).rejects.toThrow(message);
  });

  it("preserves an explicit backend login message", async () => {
    axiosMocks.post.mockRejectedValue({ response: { data: "Kontot är låst." } });

    await expect(loginUser("anna@example.com", "Password123!")).rejects.toThrow(
      "Kontot är låst.",
    );
  });
});
