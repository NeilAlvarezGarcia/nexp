"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { errorMessage } from "./format";

/**
 * Loads data from the store after mount, and again when `key` changes or
 * `reload()` is called. `data` is undefined until the first load resolves.
 */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key });
  const [version, setVersion] = useState(0);
  const run = useEffectEvent(load);

  useEffect(() => {
    let cancelled = false;
    run().then(
      (data) => !cancelled && setState({ key, data }),
      (error) => !cancelled && setState({ key, error: errorMessage(error) }),
    );
    return () => {
      cancelled = true;
    };
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = state.key === key ? state : undefined;
  return { data: current?.data, error: current?.error, reload };
}
