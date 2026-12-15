// One timing and easing scale for every animation in the app, so motion feels like one system.
// CSS uses the same curve through the Tailwind `ease-brand` class and the keyframes in globals.css.
export const EASE = [0.22, 1, 0.36, 1] as const; // quick start, long soft settle
export const DUR = {
  fast: 0.18, // hover, press, focus
  base: 0.45, // reveals, view changes
  slow: 0.8, // bars, charts, first count-up
} as const;
/** Gap between items in a staggered reveal, in seconds. */
export const STAGGER = 0.07;
/** How far a block rises while it fades in, in pixels. */
export const RISE = 14;
