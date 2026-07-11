import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { DotLottiePlayer } from "@/components/animation/DotLottiePlayer";
import { useReducedMotion } from "@/components/hooks/useReducedMotion";
import { animationUrl, type AnimationSlug } from "@/lib/catalog-animations";
import { rocketImageUrl } from "@/lib/catalog-assets";
import { getRocketPhase, type RocketPhase } from "@/lib/practice/rocket-phases";

interface RocketTimerProps {
  durationSeconds: number;
  elapsedSeconds: number;
}

const PHASE_LOTTIE: Record<RocketPhase, { slug: AnimationSlug; loop: boolean }> = {
  launch: { slug: "rocket-launch", loop: false },
  fly: { slug: "rocket-fly", loop: true },
  land: { slug: "rocket-land", loop: true },
};

const POSITION_SYNC_TRANSITION = { type: "linear" as const, duration: 0.1 };
const PHASE_CROSSFADE_DURATION = 0.25;

function RocketTimerFallback({ durationSeconds, elapsedSeconds }: RocketTimerProps) {
  const progress = Math.min(1, elapsedSeconds / durationSeconds);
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

function AnimatedRocketTimer({ durationSeconds, elapsedSeconds }: RocketTimerProps) {
  const [useSvgFallback, setUseSvgFallback] = useState(false);

  const progress = Math.min(1, elapsedSeconds / durationSeconds);
  const rocketLeft = `calc(${progress * 100}% - ${progress * 5}rem)`;
  const phase = getRocketPhase(elapsedSeconds, durationSeconds);
  const { slug, loop } = PHASE_LOTTIE[phase];

  return (
    <div
      className="relative mb-6 h-16 w-full overflow-visible rounded-full border border-white/10 bg-white/5"
      aria-hidden
    >
      <div className="absolute inset-y-0 right-14 left-4 flex items-center overflow-hidden rounded-full">
        <div className="h-1 w-full rounded-full bg-white/10">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-orange-400/60 to-purple-400/80"
            animate={{ width: `${progress * 100}%` }}
            transition={POSITION_SYNC_TRANSITION}
          />
        </div>
      </div>
      <div
        className="absolute top-1/2 right-3 size-10 -translate-y-1/2 rounded-full bg-gradient-to-br from-violet-400 to-indigo-700 shadow-[0_0_12px_rgba(139,92,246,0.6)]"
        aria-hidden
      >
        <div className="absolute inset-1 rounded-full bg-gradient-to-br from-purple-300/40 to-transparent" />
      </div>
      <motion.div
        className="absolute top-1/2 z-10 size-20 -translate-y-1/2"
        animate={{ left: rocketLeft }}
        transition={POSITION_SYNC_TRANSITION}
      >
        <div className="relative size-20">
          {useSvgFallback ? (
            <img src={rocketImageUrl()} alt="" width={80} height={80} className="size-20" />
          ) : (
            <AnimatePresence initial={false}>
              <motion.div
                key={phase}
                className="absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: PHASE_CROSSFADE_DURATION, ease: "easeInOut" }}
              >
                <DotLottiePlayer
                  src={animationUrl(slug)}
                  loop={loop}
                  autoplay
                  className="size-20"
                  onError={() => {
                    setUseSvgFallback(true);
                  }}
                />
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export function RocketTimer({ durationSeconds, elapsedSeconds }: RocketTimerProps) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <RocketTimerFallback durationSeconds={durationSeconds} elapsedSeconds={elapsedSeconds} />;
  }

  return <AnimatedRocketTimer durationSeconds={durationSeconds} elapsedSeconds={elapsedSeconds} />;
}
