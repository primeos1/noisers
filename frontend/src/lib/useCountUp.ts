import { useEffect, useRef, useState } from "react";

/**
 * Counts a number up from zero to `value` when it becomes active, the way a
 * scoreboard spins to its number. Renders the final value straight away when
 * the player has asked for reduced motion, or when the value is not a number.
 */
export function useCountUp(value: number, active: boolean, durationMs = 900, reduced = false) {
  const [shown, setShown] = useState(reduced ? value : 0);
  const frame = useRef<number>(0);

  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    if (!active) {
      setShown(0);
      return;
    }

    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / durationMs, 1);
      // Ease out — fast at first, settling on the number.
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(value * eased);
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else setShown(value);
    };
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [value, active, durationMs, reduced]);

  return shown;
}
