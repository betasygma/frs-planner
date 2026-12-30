import { apiRequest } from "../api/client";

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

/** Untuk pemakai yang butuh seluruh daftar (dropdown, pilihan skema). */
export async function fetchAll<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const separator = path.includes("?") ? "&" : "?";
    const response = await apiRequest<Paginated<T>>(`${path}${separator}page=${page}&limit=100`);
    items.push(...response.data);
    totalPages = response.meta.totalPages;
    page += 1;
  } while (page <= totalPages);
  return items;
}
