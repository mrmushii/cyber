"use client";

import { useCallback, useRef, useState } from "react";

/** Runs one async mutation at a time and tracks pending, success and error state for a form or button. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const busyRef = useRef(false);

  const run = useCallback(async (fn: () => Promise<unknown>, successMessage = "", fallback = "That didn't work. Try again.") => {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setOk("");
    try {
      await fn();
      setOk(successMessage);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const reset = useCallback(() => {
    setError("");
    setOk("");
  }, []);

  return { busy, error, ok, run, reset };
}
