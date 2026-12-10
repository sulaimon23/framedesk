import { useReducedMotion, type Transition, type Variants } from 'motion/react';

export const duration = { fast: 0.12, base: 0.15, slow: 0.2 } as const;
export const easeOut = [0, 0, 0.2, 1] as const;

export const transition: Transition = { duration: duration.base, ease: easeOut };

export const fade: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: duration.fast, ease: easeOut } },
  exit: { opacity: 0, transition: { duration: duration.fast, ease: easeOut } },
};

export const fadeRise: Variants = {
  hidden: { opacity: 0, y: 4 },
  visible: { opacity: 1, y: 0, transition: { duration: duration.base, ease: easeOut } },
  exit: { opacity: 0, y: 4, transition: { duration: duration.fast, ease: easeOut } },
};

export const listStagger: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.03 } },
};

/** Spring for the workspace indicator (layoutId). */
export const indicatorSpring: Transition = { type: 'spring', stiffness: 500, damping: 40 };

/** useReducedMotion that always returns a boolean. */
export function useReducedMotionSafe(): boolean {
  return useReducedMotion() ?? false;
}
