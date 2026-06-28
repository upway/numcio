import { useEffect, useRef, useState } from "react";

export function useSessionTimer(
  durationSeconds: number,
  startedAt: number | null,
  active: boolean,
  onExpire?: () => void,
) {
  const [now, setNow] = useState(() => performance.now());
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!active || startedAt === null) {
      expiredRef.current = false;
      return;
    }

    expiredRef.current = false;

    const interval = setInterval(() => {
      const currentNow = performance.now();
      setNow(currentNow);

      const elapsed = Math.min(durationSeconds, Math.floor((currentNow - startedAt) / 1000));
      if (elapsed >= durationSeconds && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current?.();
      }
    }, 100);

    return () => {
      clearInterval(interval);
    };
  }, [active, startedAt, durationSeconds]);

  if (!active || startedAt === null) {
    return { elapsedSeconds: 0, isExpired: false };
  }

  const elapsedSeconds = Math.min(durationSeconds, Math.floor((now - startedAt) / 1000));
  const isExpired = elapsedSeconds >= durationSeconds;

  return { elapsedSeconds, isExpired };
}
