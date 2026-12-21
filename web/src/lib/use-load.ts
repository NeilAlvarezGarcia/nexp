"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { useT } from "@/components/i18n";
import { onDataReplaced } from "./data/local-db";
import { errorMessage } from "./format";

/**
 * Loads data from the store after mount, and again when `key` changes or
 * `reload()` is called. `data` is undefined until the first load resolves.
 */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<{ key: string; data?: T; failure?: { error: unknown } }>({ key });
  const [version, setVersion] = useState(0);
  const run = useEffectEvent(load);
  const t = useT();

  useEffect(() => {
    let cancelled = false;
    run().then(
      (data) => !cancelled && setState({ key, data }),
      (error) => !cancelled && setState({ key, failure: { error } }),
    );
    return () => {
      cancelled = true;
    };
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  // A sync brought changes from another device: what is on screen is out of date.
  useEffect(() => onDataReplaced(reload), [reload]);
  const current = state.key === key ? state : undefined;
  const error = current?.failure && errorMessage(current.failure.error, t.somethingWrong);
  return { data: current?.data, error, reload };
}
