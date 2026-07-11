/** Animation slugs served from `public/animations/`. */
export type AnimationSlug = "rocket-launch" | "rocket-fly" | "rocket-land" | "streak-celebration";

const ANIMATION_SLUGS: readonly AnimationSlug[] = [
  "rocket-launch",
  "rocket-fly",
  "rocket-land",
  "streak-celebration",
] as const;

/** Public URL for a catalog animation JSON file, by slug. */
export function animationUrl(slug: AnimationSlug): string {
  return `/animations/${slug}.json`;
}

export function isAnimationSlug(value: string): value is AnimationSlug {
  return (ANIMATION_SLUGS as readonly string[]).includes(value);
}
