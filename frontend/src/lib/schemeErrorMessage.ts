import { ApiRequestError } from "../api/client";

/** Pesan dari server sudah diterjemahkan oleh klien API; di sini hanya konteks skema. */
export function schemeErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    if (error.statusCode === 403) return "Anda tidak memiliki izin untuk mengubah skema ini.";
    if ([404, 409, 422].includes(error.statusCode)) return error.message;
  }
  return error instanceof Error ? `${fallback} ${error.message}` : fallback;
}
