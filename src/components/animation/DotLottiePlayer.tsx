import { useEffect, useRef, useState, type ComponentType } from "react";

import { useReducedMotion } from "@/components/hooks/useReducedMotion";

interface DotLottieInstance {
  addEventListener: (event: string, callback: () => void) => void;
  removeEventListener: (event: string, callback: () => void) => void;
}

interface DotLottieReactProps {
  src: string;
  loop?: boolean;
  autoplay?: boolean;
  className?: string;
  dotLottieRefCallback?: (instance: DotLottieInstance) => void;
}

interface DotLottiePlayerProps {
  src: string;
  loop?: boolean;
  autoplay?: boolean;
  className?: string;
  onComplete?: () => void;
}

export function DotLottiePlayer({ src, loop = true, autoplay = true, className, onComplete }: DotLottiePlayerProps) {
  const reducedMotion = useReducedMotion();
  const onCompleteRef = useRef(onComplete);
  const [Player, setPlayer] = useState<ComponentType<DotLottieReactProps> | null>(null);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (reducedMotion) {
      return;
    }

    let cancelled = false;

    void import("@lottiefiles/dotlottie-react").then((module) => {
      if (!cancelled) {
        setPlayer(() => module.DotLottieReact);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [reducedMotion]);

  if (reducedMotion || !Player) {
    return null;
  }

  return (
    <Player
      src={src}
      loop={loop}
      autoplay={autoplay}
      className={className}
      dotLottieRefCallback={(instance) => {
        if (!onCompleteRef.current || loop) {
          return;
        }

        const handleComplete = () => {
          onCompleteRef.current?.();
        };

        instance.addEventListener("complete", handleComplete);
      }}
    />
  );
}
