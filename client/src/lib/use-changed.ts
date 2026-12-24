/**
 * useChanged (v1.4.185 §4.2, refined in v1.4.186 §3).
 *
 * Reports whether a value changed since the previous render, with a
 * first-render guard: on the first render there is no previous value,
 * so nothing has "changed" and the hook returns false. The 185
 * version had no guard and reported changed on mount (its initial
 * state was hasChanged(undefined, value) === true), which flashed
 * change highlights on first paint — e.g. the compare verdict
 * lit up before the visitor had changed anything.
 *
 * The comparison itself is the pure hasChanged(), so the rule is
 * unit-tested without React. hasChanged keeps its contract: with no
 * previous value it reports changed (the caller — the hook — is what
 * knows whether this is the first render).
 */
import { useEffect, useRef, useState } from "react";

/** True when there is no previous value (first render) or the value differs. */
export function hasChanged<T>(prev: T | undefined, current: T): boolean {
  return prev === undefined || !Object.is(prev, current);
}

export function useChanged<T>(value: T): boolean {
  const prevRef = useRef<T | undefined>(undefined);
  // First-render guard: the first effect run records the value and
  // reports no change; only later renders compare against it.
  const firstRef = useRef(true);
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false;
      prevRef.current = value;
      setChanged(false);
      return;
    }
    setChanged(hasChanged(prevRef.current, value));
    prevRef.current = value;
  }, [value]);
  return changed;
}
