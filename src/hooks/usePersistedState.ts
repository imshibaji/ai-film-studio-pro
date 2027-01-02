import { useEffect, useState } from "react";

/**
 * Persists lightweight UI state (collapsible sections, active tabs, filters)
 * in localStorage so switching screens or restarting the app restores the
 * exact layout state the user left behind.
 *
 * Supports both direct values and lazy initializer functions `() => T`.
 */
export function usePersistedState<T>(
  key: string,
  initialValue: T | (() => T)
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        return JSON.parse(raw) as T;
      }
    } catch {
      // ignore storage / parse errors
    }
    return typeof initialValue === "function"
      ? (initialValue as () => T)()
      : initialValue;
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // ignore quota / storage errors
    }
  }, [key, state]);

  return [state, setState];
}
