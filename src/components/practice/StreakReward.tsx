import { AnimatePresence, m } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { DotLottiePlayer } from "@/components/animation/DotLottiePlayer";
import { motionTransition, rewardPopIn } from "@/components/animation/motion-presets";
import { useReducedMotion } from "@/components/hooks/useReducedMotion";
import { animationUrl } from "@/lib/catalog-animations";
import { cn } from "@/lib/utils";

const REDUCED_MOTION_REWARD_MS = 1500;

interface StreakRewardProps {
  visible: boolean;
  onComplete: () => void;
}

function StreakRewardToast({ onComplete }: { onComplete: () => void }) {
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const timer = setTimeout(() => {
      onCompleteRef.current();
    }, REDUCED_MOTION_REWARD_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [onComplete]);

  return (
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
  );
}

function StreakRewardLottie({ visible, onComplete }: StreakRewardProps) {
  const [useToastFallback, setUseToastFallback] = useState(false);

  return (
    <AnimatePresence>
      {visible && (
        <m.div
          key="streak-reward"
          className="pointer-events-none absolute top-0 left-1/2 z-10 -translate-x-1/2"
          role="status"
          aria-live="polite"
          variants={rewardPopIn}
          initial="initial"
          animate="animate"
          exit="exit"
          transition={motionTransition(false)}
        >
          {useToastFallback ? (
            <StreakRewardToast onComplete={onComplete} />
          ) : (
            <DotLottiePlayer
              src={animationUrl("streak-celebration")}
              loop={false}
              autoplay
              className="size-48"
              onComplete={onComplete}
              onError={() => {
                setUseToastFallback(true);
              }}
            />
          )}
        </m.div>
      )}
    </AnimatePresence>
  );
}

function StreakRewardReducedMotion({ visible, onComplete }: StreakRewardProps) {
  if (!visible) return null;

  return (
    <div className="pointer-events-none absolute top-0 left-1/2 z-10 -translate-x-1/2" role="status" aria-live="polite">
      <StreakRewardToast onComplete={onComplete} />
    </div>
  );
}

export function StreakReward({ visible, onComplete }: StreakRewardProps) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <StreakRewardReducedMotion visible={visible} onComplete={onComplete} />;
  }

  return <StreakRewardLottie visible={visible} onComplete={onComplete} />;
}
