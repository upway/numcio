import { useEffect, useRef, useState } from "react";
import { rocketImageUrl } from "@/lib/catalog-assets";

interface RocketTimerProps {
  durationSeconds: number;
  startedAt: number;
  onExpire: () => void;
}

export function RocketTimer({ durationSeconds, startedAt, onExpire }: RocketTimerProps) {
  const [progress, setProgress] = useState(0);
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    expiredRef.current = false;

    let raf = 0;
    const tick = () => {
      const elapsed = (performance.now() - startedAt) / 1000;
      const nextProgress = Math.min(1, elapsed / durationSeconds);
      setProgress(nextProgress);

      if (nextProgress >= 1) {
        if (!expiredRef.current) {
          expiredRef.current = true;
          onExpireRef.current();
        }
        return;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
    };
  }, [durationSeconds, startedAt]);

  const rocketLeft = `calc(${progress * 100}% - ${progress * 3}rem)`;

  return (
    <div
      className="relative mb-6 h-16 w-full overflow-hidden rounded-full border border-white/10 bg-white/5"
      aria-hidden
    >
      <div className="absolute inset-y-0 right-14 left-4 flex items-center">
        <div className="h-1 w-full rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-orange-400/60 to-purple-400/80"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>
      <div
        className="absolute top-1/2 right-3 size-10 -translate-y-1/2 rounded-full bg-gradient-to-br from-violet-400 to-indigo-700 shadow-[0_0_12px_rgba(139,92,246,0.6)]"
        aria-hidden
      >
        <div className="absolute inset-1 rounded-full bg-gradient-to-br from-purple-300/40 to-transparent" />
      </div>
      <img
        src={rocketImageUrl()}
        alt=""
        width={48}
        height={48}
        className="absolute top-1/2 size-12 -translate-y-1/2"
        style={{ left: rocketLeft }}
      />
    </div>
  );
}
