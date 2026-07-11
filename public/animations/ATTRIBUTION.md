# Animation asset attribution

Curated free assets for the numcio practice animation catalog.

**Runtime format:** The app loads Lottie JSON via `lottie-web` (`/animations/lottie.min.js`) and `animationUrl()` paths ending in `.json`. Original dotLottie (`.lottie`) archives are retained for archival preview and drag-and-drop inspection.

## How to preview

**CDN / JSON links are not viewers** — they download raw animation data for developers, not a playable preview.

To see what each committed asset looks like:

1. **Local catalog (recommended):** run `npm run dev`, then open [http://localhost:4321/animations/preview](http://localhost:4321/animations/preview)
2. **Drag-and-drop:** open [dotLottie Web preview](https://lottiefiles.github.io/dotlottie-web/) and drop any file from `public/animations/*.lottie`
3. **Noto sources:** the **Source** links below open Google's animated emoji hub with a live preview (not the CDN JSON links)

## rocket-launch.lottie

- **Source:** LottieFiles community package `lf20_myejiggj` ("01 - Rocket")
- **Preview:** [local catalog page](http://localhost:4321/animations/preview) (dev) or [dotLottie Web](https://lottiefiles.github.io/dotlottie-web/) (drop `rocket-launch.lottie`)
- **Original CDN (JSON data, not a viewer):** [https://assets9.lottiefiles.com/packages/lf20_myejiggj.json](https://assets9.lottiefiles.com/packages/lf20_myejiggj.json)
- **Browse (approximate):** [LottieFiles rocket search](https://lottiefiles.com/free-animations/rocket) — no stable per-animation page was available for this legacy package ID
- **License:** [Lottie Simple License](https://lottiefiles.com/page/license) (free commercial use; no attribution required)
- **Notes:** Illustrated rocket launch sequence ("01 - Rocket").

## rocket-fly.lottie

- **Source (live preview):** Google Noto Emoji Animation — [Flying Saucer (U+1F6F8)](https://googlefonts.github.io/noto-emoji-animation/?selected=Animated%20Emoji%3Aemoji_flying-saucer%3A)
- **Original CDN (JSON data, not a viewer):** [https://fonts.gstatic.com/s/e/notoemoji/latest/1f6f8/lottie.json](https://fonts.gstatic.com/s/e/notoemoji/latest/1f6f8/lottie.json)
- **License:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Attribution:** Animated emoji by Google Noto (CC BY 4.0)
- **Notes:** Cosmic flight loop for mid-session timer phase.

## rocket-land.lottie

- **Source (live preview):** Google Noto Emoji Animation — [Shooting Star (U+1F4AB)](https://googlefonts.github.io/noto-emoji-animation/?selected=Animated%20Emoji%3Aemoji_shooting-star%20ok%3A)
- **Original CDN (JSON data, not a viewer):** [https://fonts.gstatic.com/s/e/notoemoji/latest/1f4ab/lottie.json](https://fonts.gstatic.com/s/e/notoemoji/latest/1f4ab/lottie.json)
- **License:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Attribution:** Animated emoji by Google Noto (CC BY 4.0)
- **Notes:** Descending star motion for final landing phase.

## streak-celebration.lottie

- **Source (live preview):** Google Noto Emoji Animation — [Party Popper (U+1F389)](https://googlefonts.github.io/noto-emoji-animation/?selected=Animated%20Emoji%3Aemoji_party-popper%3A)
- **Original CDN (JSON data, not a viewer):** [https://fonts.gstatic.com/s/e/notoemoji/latest/1f389/lottie.json](https://fonts.gstatic.com/s/e/notoemoji/latest/1f389/lottie.json)
- **License:** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Attribution:** Animated emoji by Google Noto (CC BY 4.0)
- **Notes:** One-shot celebration for 3-in-a-row streak reward.

## Packaging

JSON sources were downloaded once. Each slug exists as:

- `<slug>.json` — served at runtime by `lottie-web` (SVG renderer)
- `<slug>.lottie` — dotLottie v1.0 archive (manifest + animation JSON) for preview/archival

No third-party CDN links are required at runtime.
