import { useEffect, useState } from "react";

export function useSessionTimer(durationSeconds: number, startedAt: number | null, active: boolean) {
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    if (!active || startedAt === null) return;

    const interval = setInterval(() => {
      setNow(performance.now());
    }, 100);

    return () => {
      clearInterval(interval);
    };
  }, [active, startedAt]);

  if (!active || startedAt === null) {
    return { elapsedSeconds: 0, isExpired: false };
  }

  const elapsedSeconds = Math.min(durationSeconds, Math.floor((now - startedAt) / 1000));
  const isExpired = elapsedSeconds >= durationSeconds;

  return { elapsedSeconds, isExpired };
}
