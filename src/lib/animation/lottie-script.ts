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

/** Load lottie-web from a static script (avoids Vite bundling issues in Cloudflare dev). */
export function loadLottieScript(): Promise<LottiePlayer> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Lottie requires a browser environment"));
  }

  if (window.lottie) {
    return Promise.resolve(window.lottie);
  }

  loadPromise ??= new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${LOTTIE_SCRIPT}"]`);
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.lottie) {
          resolve(window.lottie);
        } else {
          reject(new Error("Lottie script loaded but window.lottie is missing"));
        }
      });
      existing.addEventListener("error", () => {
        reject(new Error(`Failed to load ${LOTTIE_SCRIPT}`));
      });
      return;
    }

    const script = document.createElement("script");
    script.src = LOTTIE_SCRIPT;
    script.async = true;
    script.onload = () => {
      if (window.lottie) {
        resolve(window.lottie);
      } else {
        reject(new Error("Lottie script loaded but window.lottie is missing"));
      }
    };
    script.onerror = () => {
      reject(new Error(`Failed to load ${LOTTIE_SCRIPT}`));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}
