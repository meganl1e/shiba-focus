"use client";

import { useEffect, useState } from "react";

/**
 * Persist a piece of state in localStorage. SSR-safe: it renders `initial`
 * on the server and first client paint (avoiding hydration mismatch), then
 * hydrates from storage after mount. Isolated here so v1's localStorage can
 * be swapped for a real backend later without touching components.
 */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      // ignore corrupt/unavailable storage
    }
    setLoaded(true);
  }, [key]);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore quota/availability errors
    }
  }, [key, value, loaded]);

  return [value, setValue, loaded] as const;
}
