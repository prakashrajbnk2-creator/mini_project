/* Motion tokens — mirrored from tokens.css so JS animations use the
   exact same values as CSS transitions. Nothing else defines timings. */

export const DUR = {
  fast: 0.12,
  base: 0.2,
  slow: 0.32,
} as const

export const EASE_OUT = [0.22, 1, 0.36, 1] as const
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const
