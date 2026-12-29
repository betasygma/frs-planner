import { useEffect, useRef, useState } from "react";

export const SEARCH_DELAY_MS = 300;

/**
 * Nilai yang baru berubah setelah pengguna berhenti mengetik.
 * onCommit dijalankan bersamaan, sehingga reset halaman tidak memicu permintaan tambahan.
 */
export function useDebouncedValue(value: string, onCommit: () => void): string {
  const [debounced, setDebounced] = useState(value);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  useEffect(() => {
    if (value === debounced) return;
    const timer = window.setTimeout(() => {
      setDebounced(value);
      commitRef.current();
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [value, debounced]);

  return debounced;
}
