import type { Transition, Variants } from "motion/react";

export const fadeSlideIn: Variants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -12 },
};

export const fadeSlideOut: Variants = {
  initial: { opacity: 1, y: 0 },
  animate: { opacity: 0, y: -12 },
  exit: { opacity: 0, y: -12 },
};

export const rewardPopIn: Variants = {
  initial: { opacity: 0, scale: 0.85 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.95 },
};

export function motionTransition(reducedMotion: boolean): Transition {
  if (reducedMotion) {
    return { duration: 0 };
  }

  return { type: "spring", stiffness: 320, damping: 28 };
}
