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

async function requestError(response: Response, path: string): Promise<ApiRequestError> {
  const body = (await response.json().catch(() => null)) as ApiError | null;
  if (response.status === 401 && path !== "/auth/refresh") {
    unauthorizedHandler?.();
  }
  const message = Array.isArray(body?.message)
    ? body.message.join(" ")
    : body?.message;
  return new ApiRequestError(
    message ?? `Permintaan gagal (${response.status})`,
    response.status,
  );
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
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
  if (!response.ok) {
    throw await requestError(response, path);
  }
  return response.json() as Promise<T>;
}

export async function apiBlob(path: string): Promise<Blob> {
  const headers = new Headers({ Accept: "*/*" });
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`/api${path}`, {
    headers,
    credentials: "include",
  });
  if (!response.ok) {
    throw await requestError(response, path);
  }
  return response.blob();
}
