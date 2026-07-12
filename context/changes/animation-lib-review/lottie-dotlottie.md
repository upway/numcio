# Lottie / dotLottie — Context7 Reference

**Source:** Context7 (`/lottiefiles/dotlottie-web`)  
**Fetched:** 2026-07-11  
**Package:** `@lottiefiles/dotlottie-react`  
**Role in numcio:** Illustrated motion — rocket phases, streak rewards, avatar reactions, celebration assets.

---

## Install

```bash
npm install @lottiefiles/dotlottie-react
```

---

## Basic usage

```tsx
import { DotLottieReact } from "@lottiefiles/dotlottie-react";

function Animation() {
  return (
    <DotLottieReact
      src="path/to/animation.lottie"
      loop
      autoplay
    />
  );
}
```

`src` can be a local path or remote URL (e.g. hosted `.lottie` file).

---

## Key props

| Prop | Purpose |
|------|---------|
| `src` | Path or URL to `.lottie` (or compatible Lottie) file |
| `autoplay` | Start playing on mount |
| `loop` | Repeat animation |
| `dotLottieRefCallback` | Callback to get player instance for programmatic control |

---

## Playback control

Use `dotLottieRefCallback` to hold a ref to the underlying player:

```tsx
import { useRef } from "react";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";

function ControlledAnimation() {
  const dotLottieRef = useRef(null);

  return (
    <div>
      <DotLottieReact
        src="path/to/animation.lottie"
        loop
        autoplay
        dotLottieRefCallback={(dotLottie) => {
          dotLottieRef.current = dotLottie;
        }}
      />
      <button onClick={() => dotLottieRef.current?.play()}>Play</button>
      <button onClick={() => dotLottieRef.current?.pause()}>Pause</button>
      <button onClick={() => dotLottieRef.current?.stop()}>Stop</button>
      <button onClick={() => dotLottieRef.current?.setFrame(30)}>Seek to frame 30</button>
    </div>
  );
}
```

**Player methods:** `play()`, `pause()`, `stop()`, `setFrame(n)`.

Useful for numcio: play streak reward once (`loop={false}`), then call `onComplete` logic via ref or event when animation ends.

---

## numcio integration notes

- Use in **React islands only** (`client:load` / `client:visible`) — requires DOM/canvas.
- Pair with a central **animation catalog** (`slug → src`) rather than hardcoding paths in components.
- Prefer `.lottie` format (smaller than raw JSON).
- Asset files live in `public/animations/` or CDN; player stays free (MIT).

---

## Related Context7 libraries

| Library ID | Notes |
|------------|-------|
| `/lottiefiles/dotlottie-web` | Primary — dotLottie Web + React wrapper |
| `/gamote/lottie-react` | Alternative JSON-based player (`lottie-react`) |
| `/lottiefiles/lottie-docs` | Lottie format spec, not React-specific |

---

## Official links

- [dotlottie-web repo](https://github.com/lottiefiles/dotlottie-web)
- [React package README](https://github.com/lottiefiles/dotlottie-web/blob/main/packages/react/README.md)
