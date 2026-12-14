import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ME_URL } from "./apiUrl";

const authServiceMocks = vi.hoisted(() => ({
  loginUser: vi.fn(),
  loginWithGoogle: vi.fn(),
  logoutUser: vi.fn(),
  tryRestoreAuth: vi.fn(),
}));

const apiServiceMocks = vi.hoisted(() => ({
  get: vi.fn(),
  resetAuthExpiredState: vi.fn(),
  unsubscribe: vi.fn(),
  authExpiredListener: undefined as (() => void) | undefined,
}));

const tokenStoreMocks = vi.hoisted(() => ({
  getAccessToken: vi.fn(),
  clearAccessToken: vi.fn(),
}));

vi.mock("./authService", () => authServiceMocks);
vi.mock("./apiService", () => ({
  api: { get: apiServiceMocks.get },
  resetAuthExpiredState: apiServiceMocks.resetAuthExpiredState,
  subscribeToAuthExpired: (listener: () => void) => {
    apiServiceMocks.authExpiredListener = listener;
    return apiServiceMocks.unsubscribe;
  },
}));
vi.mock("./tokenStore", () => tokenStoreMocks);

import { AuthProvider, useAuth } from "./authContext";

const AuthProbe = () => {
  const { isAuthenticated, isLoading, user } = useAuth();

  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="authenticated">{String(isAuthenticated)}</span>
      <span data-testid="email">{user?.email ?? "none"}</span>
    </div>
  );
};

describe("AuthProvider session lifecycle", () => {
  beforeEach(() => {
    authServiceMocks.tryRestoreAuth.mockResolvedValue(false);
    apiServiceMocks.get.mockResolvedValue({ data: {} });
    apiServiceMocks.authExpiredListener = undefined;
    tokenStoreMocks.getAccessToken.mockReturnValue(null);
  });

  it("restores through the refresh cookie and then loads the current profile", async () => {
    authServiceMocks.tryRestoreAuth.mockResolvedValue(true);
    apiServiceMocks.get.mockResolvedValue({
      data: {
        userId: "user-1",
        email: "customer@elsabeauty.se",
        role: "Customer",
        firstName: "Elsa",
      },
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(await screen.findByText("customer@elsabeauty.se")).toBeInTheDocument();
    expect(screen.getByTestId("loading")).toHaveTextContent("false");
    expect(screen.getByTestId("authenticated")).toHaveTextContent("true");
    expect(authServiceMocks.tryRestoreAuth).toHaveBeenCalledTimes(1);
    expect(apiServiceMocks.get).toHaveBeenCalledWith(ME_URL);
  });

  it("stays anonymous and does not request a profile when restoration fails", async () => {
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId("loading")).toHaveTextContent("false"));
    expect(screen.getByTestId("authenticated")).toHaveTextContent("false");
    expect(screen.getByTestId("email")).toHaveTextContent("none");
    expect(apiServiceMocks.get).not.toHaveBeenCalled();
  });

  it("clears authenticated UI state when the shared auth-expired signal fires", async () => {
    authServiceMocks.tryRestoreAuth.mockResolvedValue(true);
    apiServiceMocks.get.mockResolvedValue({
      data: { userId: "user-1", email: "customer@elsabeauty.se" },
    });

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );

    expect(await screen.findByText("customer@elsabeauty.se")).toBeInTheDocument();

    act(() => apiServiceMocks.authExpiredListener?.());

    expect(tokenStoreMocks.clearAccessToken).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("authenticated")).toHaveTextContent("false");
    expect(screen.getByTestId("email")).toHaveTextContent("none");
  });
});
