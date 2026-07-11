import type { AnimationItem } from "lottie-web";
import { useEffect, useRef, useState } from "react";

import { useReducedMotion } from "@/components/hooks/useReducedMotion";
import { loadLottieScript } from "@/lib/animation/lottie-script";

interface DotLottiePlayerProps {
  src: string;
  loop?: boolean;
  autoplay?: boolean;
  className?: string;
  onComplete?: () => void;
  onReady?: () => void;
  onError?: () => void;
}

export function DotLottiePlayer({
  src,
  loop = true,
  autoplay = true,
  className = "size-40",
  onComplete,
  onReady,
  onError,
}: DotLottiePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const onCompleteRef = useRef(onComplete);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    if (reducedMotion) {
      return;
    }

    const container = containerRef.current;
    if (!container) {
      return;
    }

    let animation: AnimationItem | undefined;
    let cancelled = false;

    void loadLottieScript()
      .then((lottie) => {
        if (cancelled || !containerRef.current) {
          return;
        }

        animation = lottie.loadAnimation({
          container: containerRef.current,
          renderer: "svg",
          loop,
          autoplay,
          path: src,
        });

        animation.addEventListener("DOMLoaded", () => {
          onReadyRef.current?.();
        });

        animation.addEventListener("data_failed", () => {
          setError(`Failed to load animation: ${src}`);
          onErrorRef.current?.();
        });

        if (!loop) {
          animation.addEventListener("complete", () => {
            onCompleteRef.current?.();
          });
        }
      })
      .catch((loadError: unknown) => {
        if (cancelled) {
          return;
        }
        const message = loadError instanceof Error ? loadError.message : "Failed to load Lottie player";
        setError(message);
        onErrorRef.current?.();
      });

    return () => {
      cancelled = true;
      animation?.destroy();
    };
  }, [src, loop, autoplay, reducedMotion]);

  if (reducedMotion) {
    return null;
  }

  if (error) {
    return (
      <div
        className={`${className} grid place-items-center rounded-lg border border-red-400/30 bg-red-500/10 p-2 text-center text-xs text-red-100`}
      >
        {error}
      </div>
    );
  }

  return <div ref={containerRef} className={className} aria-hidden />;
}
