import { useEffect, useState } from "react";

/**
 * True once the browser has painted at least once after this component
 * mounted. Live-wire fetches gate on it so they never compete with the
 * first paint (v1.4.8 FOUC fix): the fetch starts after the app is
 * visible, not while the browser is still painting the shell.
 */
export function useAfterFirstPaint() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, []);
  return ready;
}
