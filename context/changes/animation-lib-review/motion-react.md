# Motion for React — Context7 Reference

**Source:** Context7 (`/websites/motion_dev`)  
**Fetched:** 2026-07-11  
**Package:** `motion`  
**Import:** `motion/react`  
**Role in numcio:** Code-driven UI motion — buttons, transitions, timer sync, layout reveals.

---

## Install

```bash
npm install motion
```

Works with Vite, Next.js, and standard React setups. See [motion.dev React installation](https://motion.dev/docs/react-installation).

---

## Basic usage

Replace HTML elements with `motion.*` components and drive animation via props:

```tsx
import { motion } from "motion/react";

function FadeIn() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    />
  );
}
```

---

## Button animations

### Hover and tap (gestures)

```tsx
import { motion } from "motion/react";

function Button() {
  return (
    <motion.button
      className="px-6 py-3 bg-indigo-600 text-white font-semibold rounded-lg"
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.9 }}
    >
      Click Me!
    </motion.button>
  );
}
```

`whileHover` and `whileTap` accept animation targets or variant names. Good fit for number pad, Play again, and auth buttons.

### With Tailwind

Motion animation props override Tailwind classes for dynamic effects — use `className` for static styles, `whileHover` / `whileTap` / `animate` for motion.

---

## Core animation props

| Prop | Purpose |
|------|---------|
| `initial` | Starting state before animate |
| `animate` | Target state — e.g. `{ opacity: 1, y: 0 }` |
| `exit` | Target when removed (needs `AnimatePresence`) |
| `transition` | Timing — e.g. `{ duration: 1 }` or spring |
| `whileHover` | State while pointer hovers |
| `whileTap` | State while pressed |
| `layout` | Animate layout changes (size/position) |
| `variants` | Named animation states for orchestration |

---

## Variants (orchestrated animations)

```tsx
const container = { hidden: { opacity: 0 }, visible: { opacity: 1 } };
const child = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } };

<motion.div variants={container} initial="hidden" animate="visible">
  {words.map((word, index) => (
    <motion.span key={index} variants={child}>
      {word}
    </motion.span>
  ))}
</motion.div>
```

Useful for summary screen text reveal and staggered problem card entrance.

---

## Layout animations

```tsx
import { useState } from "react";
import { motion } from "motion/react";

function Item({ header, content }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <motion.div layout onClick={() => setIsOpen(!isOpen)}>
      <motion.h2 layout>{header}</motion.h2>
      {isOpen ? content : null}
    </motion.div>
  );
}
```

`layout` prop animates size/position when children change — good for expandable panels without manual height calculations.

---

## Enter / exit animations (`AnimatePresence`)

Wrap conditionally rendered children so unmounting animates out:

```tsx
import { AnimatePresence, motion } from "motion/react";

<AnimatePresence>
  {isOpen && <motion.div exit={{ opacity: 0 }} />}
</AnimatePresence>
```

**Rule:** The exiting component must be a **direct child** of `AnimatePresence`.

Use for practice phase transitions (problem → summary), modals, and streak reward overlays.

---

## Integration with other UI libraries

Motion works with Base UI / Radix-style `render` props — replace default trigger with `motion.button`:

```tsx
import { Menu } from "@base-ui-components/react/menu";
import { motion } from "motion/react";

<Menu.Trigger
  render={
    <motion.button
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      whilePress={{ scale: 0.9 }}
    />
  }
/>
```

Compatible with shadcn/ui pattern: wrap or extend existing button components with `motion`.

---

## numcio integration notes

- Use in **React islands** — same as Lottie; not in `.astro` files directly.
- Default choice for **buttons, cards, timer position sync, page transitions**.
- Keep Lottie for illustrated assets; Motion for state-driven movement.
- `animate` can sync rocket X position to timer progress while Lottie handles flame/launch art.

---

## Related Context7 libraries

| Library ID | Notes |
|------------|-------|
| `/websites/motion_dev` | Primary — current Motion docs |
| `/grx7/framer-motion` | Legacy Framer Motion fork; prefer `motion` package |

---

## Official links

- [Motion for React](https://motion.dev/docs/react)
- [React installation](https://motion.dev/docs/react-installation)
- [Gestures (whileHover / whileTap)](https://motion.dev/docs/react-gestures)
- [Layout animations](https://motion.dev/docs/react-layout-group)
- [Tailwind integration](https://motion.dev/docs/react-tailwind)
