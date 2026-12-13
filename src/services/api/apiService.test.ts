import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REFRESH_TOKEN_URL } from "./apiUrl";
import {
  api,
  resetAuthExpiredState,
  subscribeToAuthExpired,
} from "./apiService";
import { clearAccessToken, getAccessToken, setAccessToken } from "./tokenStore";

const originalAdapter = api.defaults.adapter;

const responseFor = <T>(
  config: InternalAxiosRequestConfig,
  data: T,
  status = 200
): AxiosResponse<T> => ({
  data,
  status,
  statusText: status === 200 ? "OK" : "Unauthorized",
  headers: {},
  config,
});

const unauthorized = (config: InternalAxiosRequestConfig) =>
  new AxiosError(
    "Unauthorized",
    AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    responseFor(config, { title: "Unauthorized" }, 401)
  );

const authorizationHeader = (config: InternalAxiosRequestConfig): string | undefined => {
  const headers = AxiosHeaders.from(config.headers);
  const value = headers.get("Authorization");
  return typeof value === "string" ? value : undefined;
};

describe("authenticated API refresh coordination", () => {
  beforeEach(() => {
    resetAuthExpiredState();
    clearAccessToken();
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    clearAccessToken();
    resetAuthExpiredState();
  });

  it("coalesces concurrent 401 responses into one refresh and retries both requests", async () => {
    setAccessToken("old-token");
    let resolveRefresh!: (value: { data: { accessToken: string } }) => void;
    const refreshResponse = new Promise<{ data: { accessToken: string } }>((resolve) => {
      resolveRefresh = resolve;
    });
    const refreshSpy = vi.spyOn(axios, "post").mockReturnValue(refreshResponse as never);
    let adapterCalls = 0;

    api.defaults.adapter = (async (config) => {
      adapterCalls += 1;
      if (authorizationHeader(config) !== "Bearer fresh-token") {
        throw unauthorized(config);
      }
      return responseFor(config, { url: config.url });
    }) satisfies AxiosAdapter;

    const firstRequest = api.get("/api/protected/one");
    const secondRequest = api.get("/api/protected/two");

    await vi.waitFor(() => expect(refreshSpy).toHaveBeenCalledTimes(1));
    resolveRefresh({ data: { accessToken: "fresh-token" } });

    const [first, second] = await Promise.all([firstRequest, secondRequest]);

    expect(refreshSpy).toHaveBeenCalledWith(
      REFRESH_TOKEN_URL,
      {},
      { withCredentials: true }
    );
    expect(first.data).toEqual({ url: "/api/protected/one" });
    expect(second.data).toEqual({ url: "/api/protected/two" });
    expect(adapterCalls).toBe(4);
    expect(getAccessToken()).toBe("fresh-token");
  });

  it("expires the session when the refresh endpoint authoritatively rejects it", async () => {
    setAccessToken("old-token");
    const onExpired = vi.fn();
    const unsubscribe = subscribeToAuthExpired(onExpired);
    const refreshConfig = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
    vi.spyOn(axios, "post").mockRejectedValue(unauthorized(refreshConfig));
    api.defaults.adapter = (async (config) => {
      throw unauthorized(config);
    }) satisfies AxiosAdapter;

    await expect(api.get("/api/protected")).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(getAccessToken()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("keeps the local session after a transient refresh failure and permits a later retry", async () => {
    setAccessToken("old-token");
    const onExpired = vi.fn();
    const unsubscribe = subscribeToAuthExpired(onExpired);
    const refreshSpy = vi
      .spyOn(axios, "post")
      .mockRejectedValue(new AxiosError("Network unavailable", AxiosError.ERR_NETWORK));
    api.defaults.adapter = (async (config) => {
      throw unauthorized(config);
    }) satisfies AxiosAdapter;

    await expect(api.get("/api/protected/one")).rejects.toMatchObject({
      response: { status: 401 },
    });
    await expect(api.get("/api/protected/two")).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(refreshSpy).toHaveBeenCalledTimes(2);
    expect(getAccessToken()).toBe("old-token");
    expect(onExpired).not.toHaveBeenCalled();
    unsubscribe();
  });
});
