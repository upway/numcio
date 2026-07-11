import type { AnimationItem } from "lottie-web";

export interface LottiePlayer {
  loadAnimation: (params: {
    container: Element;
    renderer: "svg";
    loop: boolean;
    autoplay: boolean;
    path: string;
  }) => AnimationItem;
}

declare global {
  interface Window {
    lottie?: LottiePlayer;
  }
}

let loadPromise: Promise<LottiePlayer> | null = null;

const LOTTIE_SCRIPT = "/animations/lottie.min.js";

function resetLoader(script?: HTMLScriptElement | null) {
  loadPromise = null;
  script?.remove();
}

function resolvePlayer(resolve: (player: LottiePlayer) => void): boolean {
  if (window.lottie) {
    resolve(window.lottie);
    return true;
  }

  return false;
}

/** Load lottie-web from a static script (avoids Vite bundling issues in Cloudflare dev). */
export function loadLottieScript(): Promise<LottiePlayer> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Lottie requires a browser environment"));
  }

  if (window.lottie) {
    return Promise.resolve(window.lottie);
  }

  loadPromise ??= new Promise((resolve, reject) => {
    const fail = (message: string, script?: HTMLScriptElement | null) => {
      resetLoader(script);
      reject(new Error(message));
    };

    const existing = document.querySelector<HTMLScriptElement>(`script[src="${LOTTIE_SCRIPT}"]`);
    if (existing) {
      if (existing.complete) {
        if (!resolvePlayer(resolve)) {
          fail("Lottie script loaded but window.lottie is missing", existing);
        }
        return;
      }

      existing.addEventListener("load", () => {
        if (!resolvePlayer(resolve)) {
          fail("Lottie script loaded but window.lottie is missing", existing);
        }
      });
      existing.addEventListener("error", () => {
        fail(`Failed to load ${LOTTIE_SCRIPT}`, existing);
      });
      return;
    }

    const script = document.createElement("script");
    script.src = LOTTIE_SCRIPT;
    script.async = true;
    script.onload = () => {
      if (!resolvePlayer(resolve)) {
        fail("Lottie script loaded but window.lottie is missing", script);
      }
    };
    script.onerror = () => {
      fail(`Failed to load ${LOTTIE_SCRIPT}`, script);
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}
