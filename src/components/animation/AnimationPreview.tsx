import { animationUrl, type AnimationSlug } from "@/lib/catalog-animations";
import { DotLottiePlayer } from "@/components/animation/DotLottiePlayer";
import { SentryErrorBoundary } from "@/components/SentryErrorBoundary";

const PREVIEW_ITEMS: { slug: AnimationSlug; label: string; loop: boolean }[] = [
  { slug: "rocket-launch", label: "rocket-launch.lottie", loop: false },
  { slug: "rocket-fly", label: "rocket-fly.lottie", loop: true },
  { slug: "rocket-land", label: "rocket-land.lottie", loop: false },
  { slug: "streak-celebration", label: "streak-celebration.lottie", loop: false },
];

function AnimationPreview() {
  return (
    <div className="mx-auto max-w-5xl px-8 py-8 text-white">
      <h1 className="mb-2 text-2xl font-semibold">Practice animation catalog</h1>
      <p className="mb-8 max-w-3xl text-sm text-violet-200/80">
        Same Lottie player used in the practice session. Assets are served from{" "}
        <code className="text-violet-100">/animations/*.json</code>.
      </p>
      <div className="grid gap-6 sm:grid-cols-2">
        {PREVIEW_ITEMS.map(({ slug, label, loop }) => (
          <section key={slug} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-left">
            <h2 className="mb-3 text-base font-medium">{label}</h2>
            <div className="grid min-h-44 place-items-center rounded-xl bg-black/25">
              <DotLottiePlayer src={animationUrl(slug)} loop={loop} autoplay className="size-40" />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function AnimationPreviewIsland() {
  return (
    <SentryErrorBoundary>
      <AnimationPreview />
    </SentryErrorBoundary>
  );
}
