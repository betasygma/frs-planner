import { translateError } from "../lib/translateError";

export interface ApiError {
  statusCode: number;
  message: string | string[];
}

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

let accessToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null;
  };
}

// Endpoint yang 401-nya berarti kredensial salah, bukan token akses kedaluwarsa.
const NO_REFRESH = new Set(["/auth/login", "/auth/register", "/auth/verify", "/auth/refresh"]);

let refreshPromise: Promise<string> | null = null;

function subjectOf(token: string): string | null {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return (JSON.parse(atob(payload)) as { sub?: string }).sub ?? null;
  } catch {
    return null;
  }
}

async function requestRefresh(): Promise<string> {
  const response = await safeFetch("/api/auth/refresh", {
    method: "POST",
    headers: { Accept: "application/json" },
    credentials: "include",
  });
  if (!response.ok) throw await requestError(response);
  return ((await response.json()) as { accessToken: string }).accessToken;
}

/**
 * Token refresh hanya sekali pakai. Permintaan serentak berbagi satu panggilan,
 * dan Web Locks (bila tersedia) membuat antar-tab bergiliran.
 */
export function refreshAccessToken(): Promise<string> {
  refreshPromise ??= (async () => {
    const previous = accessToken;
    const token = navigator.locks
      ? await navigator.locks.request("frs-auth-refresh", requestRefresh)
      : await requestRefresh();
    // Tab lain bisa sudah masuk dengan akun berbeda; jangan lanjutkan memakai akun itu.
    if (previous && subjectOf(previous) !== subjectOf(token)) {
      throw new ApiRequestError("Sesi berganti akun. Silakan masuk lagi.", 401);
    }
    accessToken = token;
    return token;
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

async function requestError(response: Response): Promise<ApiRequestError> {
  const body = (await response.json().catch(() => null)) as ApiError | null;
  return new ApiRequestError(translateError(body?.message, response.status), response.status);
}

/** Kegagalan jaringan dari browser berbahasa Inggris ("Failed to fetch"). */
async function safeFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiRequestError("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.", 0);
  }
}

async function send(path: string, options: RequestInit, headers: Headers): Promise<Response> {
  const attempt = (token: string | null) => {
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return safeFetch(`/api${path}`, { ...options, headers, credentials: "include" });
  };

  const usedToken = accessToken;
  let response = await attempt(usedToken);
  if (response.status === 401 && !NO_REFRESH.has(path)) {
    try {
      // Bila token sudah diganti oleh permintaan lain, cukup ulangi dengan token itu.
      const token = accessToken && accessToken !== usedToken ? accessToken : await refreshAccessToken();
      response = await attempt(token);
    } catch (error) {
      // Gangguan jaringan atau server tidak mengakhiri sesi.
      if (error instanceof ApiRequestError && error.statusCode === 401) unauthorizedHandler?.();
      throw error;
    }
    if (response.status === 401) unauthorizedHandler?.();
  }
  if (!response.ok) throw await requestError(response);
  return response;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const response = await send(path, options, headers);
  return response.json() as Promise<T>;
}

export async function apiBlob(path: string): Promise<Blob> {
  const response = await send(path, {}, new Headers({ Accept: "*/*" }));
  return response.blob();
}
