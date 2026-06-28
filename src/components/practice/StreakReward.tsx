import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const REWARD_DURATION_MS = 1500;

interface StreakRewardProps {
  visible: boolean;
  onComplete: () => void;
}

export function StreakReward({ visible, onComplete }: StreakRewardProps) {
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!visible) return;

    const timer = setTimeout(() => {
      onCompleteRef.current();
    }, REWARD_DURATION_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="pointer-events-none absolute top-0 left-1/2 z-10 -translate-x-1/2" role="status" aria-live="polite">
      <div
        className={cn(
          "flex items-center gap-3 rounded-xl border border-amber-200/60 bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-3 shadow-lg",
          "animate-in fade-in zoom-in duration-300",
        )}
      >
        <span className="text-2xl" aria-hidden>
          ⭐
        </span>
        <div>
          <p className="text-base font-bold text-white">3 in a row!</p>
          <p className="text-xs text-amber-100">Great job!</p>
        </div>
      </div>
    </div>
  );
}
