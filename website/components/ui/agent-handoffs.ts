import type { TargetAndTransition, Transition } from "motion/react";

export interface PieceAnim {
  initial: TargetAndTransition;
  animate: TargetAndTransition;
  transition: Transition;
}

export interface AgentHandoff {
  id: string;
  family: string;
  side: number;
  slide: {
    enter: TargetAndTransition;
    center: TargetAndTransition;
    exit: TargetAndTransition;
  };
  plate: PieceAnim;
  char: (order: number, total: number) => PieceAnim;
  meta: PieceAnim;
}

type Ease = [number, number, number, number];
const EASE_BACK: Ease = [0.34, 1.56, 0.64, 1];
const EASE_OUT: Ease = [0.16, 1, 0.3, 1];
const EASE_IN: Ease = [0.45, 0, 0.9, 0.6];
const EASE_IN_OUT: Ease = [0.45, 0, 0.55, 1];
const EASE_LINEAR: Ease = [0, 0, 1, 1];

const FAMILIES = [
  "boing",
  "jelly",
  "somersault",
  "pop",
  "sway",
  "shove",
  "zoom",
  "wave",
  "tumble",
  "domino",
  "stamp",
  "hop",
  "skew",
  "slingshot",
  "flip",
  "shimmy",
  "spin",
  "sweep",
  "unfold",
  "bounce",
  "peek",
  "cartwheel",
  "pulse",
  "stretch",
  "kick",
  "tilt",
  "bob",
  "catapult",
  "iris",
  "burst",
] as const;

type Family = (typeof FAMILIES)[number];

/** Delay grows gently with letter order but is capped so long names stay snappy. */
function stagger(order: number, start: number, step: number): number {
  return start + Math.min(order * step, 0.34);
}

/**
 * Springy entrance: transforms overshoot a little for a toy-like bounce, while
 * opacity eases in on its own short curve so the spring never pushes it past 1
 * and nothing pops into view before it starts moving.
 */
function pop(delay: number, stiffness = 520, damping = 15, mass = 0.75): Transition {
  return {
    default: { type: "spring", stiffness, damping, mass, delay },
    opacity: { duration: 0.16, ease: EASE_OUT, delay },
  };
}

/**
 * Thirty playful hand-off families built from springs, squash-and-stretch,
 * bounces, swings, flips and cause-and-effect pushes with no light or sparkle
 * effects. In the impact families the plate performs the action (somersault,
 * lunge, tip, sweep, sling, kick, catapult) and the name letters react a beat
 * later, as if shoved into place. Each family has one clear gesture and
 * alternates direction with the agent index so consecutive moves never look
 * alike.
 */
export function buildHandoff(index: number, navDirection: number): AgentHandoff {
  const family: Family = FAMILIES[index % FAMILIES.length];
  const side = (index % 2 === 0 ? 1 : -1) * (navDirection >= 0 ? 1 : -1);
  const id = `${family}-${side > 0 ? "r" : "l"}`;
  const base = { id, family, side };

  switch (family) {
    case "boing": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0 },
          center: { opacity: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, y: 12, scale: 0.94, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: { opacity: 0, y: -62, scaleY: 1.28, scaleX: 0.8, rotate: -side * 12 },
          animate: {
            opacity: [0, 1, 1, 1, 1],
            y: [-62, 5, -11, 3, 0],
            scaleY: [1.28, 0.68, 1.16, 0.92, 1],
            scaleX: [0.8, 1.28, 0.86, 1.07, 1],
            rotate: [-side * 12, side * 6, -side * 4, side * 1.5, 0],
          },
          transition: {
            duration: 0.92,
            times: [0, 0.3, 0.52, 0.76, 1],
            ease: [EASE_IN, EASE_OUT, EASE_IN, EASE_OUT],
          },
        },
        char: (order) => ({
          initial: { opacity: 0, y: -34, scaleY: 0.55, rotate: order % 2 === 0 ? -12 : 12 },
          animate: { opacity: 1, y: 0, scaleY: 1, rotate: 0 },
          transition: pop(stagger(order, 0.22, 0.024), 640, 13, 0.65),
        }),
        meta: {
          initial: { opacity: 0, y: -10, scale: 0.88 },
          animate: { opacity: 1, y: 0, scale: 1 },
          transition: pop(0.44, 500, 13.5, 0.66),
        },
      };
    }

    case "jelly": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0 },
          center: { opacity: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: {
            opacity: 0,
            scale: 0.92,
            rotate: side * 2,
            transition: { duration: 0.14, ease: EASE_IN },
          },
        },
        plate: {
          initial: { opacity: 0, scaleX: 0.32, scaleY: 0.32, rotate: -side * 14 },
          animate: {
            opacity: [0, 1, 1, 1, 1, 1],
            scaleX: [0.32, 1.24, 0.82, 1.13, 0.96, 1],
            scaleY: [0.32, 1.18, 0.86, 1.09, 0.97, 1],
            rotate: [-side * 14, side * 6, -side * 4, side * 3, -side * 1, 0],
          },
          transition: {
            duration: 0.96,
            times: [0, 0.2, 0.38, 0.56, 0.74, 1],
            ease: [EASE_IN_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_IN_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            scaleX: 1.38,
            scaleY: 0.32,
            y: 8,
            rotate: order % 2 === 0 ? -9 : 9,
          },
          animate: { opacity: 1, scaleX: 1, scaleY: 1, y: 0, rotate: 0 },
          transition: pop(stagger(order, 0.18, 0.028), 480, 10.5, 0.8),
        }),
        meta: {
          initial: { opacity: 0, scaleX: 1.4, scaleY: 0.4 },
          animate: { opacity: 1, scaleX: 1, scaleY: 1 },
          transition: pop(0.42, 440, 11.5, 0.78),
        },
      };
    }

    case "pop": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0 },
          center: { opacity: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, scale: 0.86, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: { opacity: 0, scale: 0.16, rotate: side * 34 },
          animate: { opacity: 1, scale: 1, rotate: 0 },
          transition: pop(0.02, 480, 13, 0.7),
        },
        char: (order) => ({
          initial: { opacity: 0, scale: 0.12, y: 4, rotate: order % 2 === 0 ? -16 : 16 },
          animate: { opacity: 1, scale: 1, y: 0, rotate: 0 },
          transition: pop(stagger(order, 0.16, 0.028), 600, 13.5, 0.62),
        }),
        meta: {
          initial: { opacity: 0, scale: 0.28 },
          animate: { opacity: 1, scale: 1 },
          transition: pop(0.4, 500, 12.5, 0.66),
        },
      };
    }

    case "sway": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, rotate: side * 4, y: 6, scale: 0.97 },
          center: {
            opacity: 1,
            rotate: 0,
            y: 0,
            scale: 1,
            transition: { type: "spring", stiffness: 200, damping: 11.5, mass: 0.8 },
          },
          exit: {
            opacity: 0,
            rotate: -side * 3,
            scale: 0.94,
            transition: { duration: 0.15, ease: EASE_IN },
          },
        },
        plate: {
          initial: { opacity: 0, rotate: side * 48, x: side * 30, y: -12, scale: 0.68 },
          animate: { opacity: 1, rotate: 0, x: 0, y: 0, scale: 1 },
          transition: pop(0.02, 240, 9.5, 0.8),
        },
        char: (order) => ({
          initial: { opacity: 0, rotate: side * (18 + (order % 3) * 6), y: -10, x: side * 12 },
          animate: { opacity: 1, rotate: 0, y: 0, x: 0 },
          transition: pop(stagger(order, 0.14, 0.03), 280, 10.5, 0.75),
        }),
        meta: {
          initial: { opacity: 0, rotate: side * 12, x: side * 14 },
          animate: { opacity: 1, rotate: 0, x: 0 },
          transition: pop(0.42, 320, 11.5, 0.7),
        },
      };
    }

    case "zoom": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, scale: 1.1 },
          center: {
            opacity: 1,
            scale: 1,
            transition: { type: "spring", stiffness: 260, damping: 20, mass: 0.8 },
          },
          exit: { opacity: 0, scale: 0.92, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: { opacity: 0, scale: 2.08, rotate: side * 8 },
          animate: { opacity: 1, scale: 1, rotate: 0 },
          transition: pop(0.02, 320, 15, 0.75),
        },
        char: (order) => ({
          initial: { opacity: 0, scale: 2.1, rotate: order % 2 === 0 ? -side * 6 : side * 6 },
          animate: { opacity: 1, scale: 1, rotate: 0 },
          transition: pop(stagger(order, 0.16, 0.022), 440, 14, 0.66),
        }),
        meta: {
          initial: { opacity: 0, scale: 1.7 },
          animate: { opacity: 1, scale: 1 },
          transition: pop(0.42, 420, 14.5, 0.68),
        },
      };
    }

    case "wave": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0 },
          center: { opacity: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: {
            opacity: 0,
            scale: 0.94,
            y: 10,
            transition: { duration: 0.15, ease: EASE_IN },
          },
        },
        plate: {
          initial: { opacity: 0, rotate: -side * 14, y: -14 },
          animate: {
            opacity: [0, 1, 1, 1, 1],
            rotate: [-side * 14, side * 10, -side * 5, side * 2, 0],
            y: [-14, 7, -5, 2, 0],
          },
          transition: {
            duration: 0.82,
            times: [0, 0.32, 0.6, 0.82, 1],
            ease: [EASE_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            y: order % 2 === 0 ? 26 : -26,
            rotate: order % 2 === 0 ? 14 : -14,
          },
          animate: { opacity: 1, y: 0, rotate: 0 },
          transition: pop(stagger(order, 0.18, 0.028), 560, 11.5, 0.68),
        }),
        meta: {
          initial: { opacity: 0, y: 12 },
          animate: { opacity: 1, y: 0 },
          transition: pop(0.46, 500, 13, 0.68),
        },
      };
    }

    case "tumble": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, x: side * 54, rotate: side * 2.5 },
          center: {
            opacity: 1,
            x: 0,
            rotate: 0,
            transition: { type: "spring", stiffness: 300, damping: 20, mass: 0.8 },
          },
          exit: {
            opacity: 0,
            x: -side * 48,
            rotate: -side * 2,
            transition: { duration: 0.16, ease: EASE_IN },
          },
        },
        plate: {
          initial: { opacity: 0, x: side * 46, rotate: -side * 145, scale: 0.52 },
          animate: { opacity: 1, x: 0, rotate: 0, scale: 1 },
          transition: pop(0.02, 320, 15, 0.78),
        },
        char: (order) => ({
          initial: { opacity: 0, x: side * 30, y: 12, rotate: side * 20 },
          animate: { opacity: 1, x: 0, y: 0, rotate: 0 },
          transition: pop(stagger(order, 0.2, 0.022), 560, 14, 0.68),
        }),
        meta: {
          initial: { opacity: 0, x: side * 18 },
          animate: { opacity: 1, x: 0 },
          transition: pop(0.46, 500, 14, 0.68),
        },
      };
    }

    case "stamp": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, scale: 0.94, y: 8 },
          center: {
            opacity: 1,
            scale: 1,
            y: 0,
            transition: { type: "spring", stiffness: 320, damping: 18, mass: 0.7 },
          },
          exit: { opacity: 0, scale: 0.94, y: -8, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: { opacity: 0, scale: 1.45, y: -34, rotate: -side * 10 },
          animate: {
            opacity: [0, 1, 1, 1, 1],
            scale: [1.45, 0.86, 1.08, 0.97, 1],
            y: [-34, 3, -5, 1, 0],
            rotate: [-side * 10, side * 4, -side * 2, side * 0.8, 0],
          },
          transition: {
            duration: 0.72,
            times: [0, 0.3, 0.52, 0.76, 1],
            ease: [EASE_IN, EASE_OUT, EASE_IN, EASE_OUT],
          },
        },
        char: (order) => ({
          initial: { opacity: 0, y: 12, scaleY: 0.45, scaleX: 1.18 },
          animate: { opacity: 1, y: 0, scaleY: 1, scaleX: 1 },
          transition: pop(stagger(order, 0.18, 0.04), 680, 15.5, 0.62),
        }),
        meta: {
          initial: { opacity: 0, y: 10, scaleY: 0.65 },
          animate: { opacity: 1, y: 0, scaleY: 1 },
          transition: pop(0.5, 540, 14, 0.68),
        },
      };
    }

    case "hop": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, y: 22 },
          center: {
            opacity: 1,
            y: 0,
            transition: { type: "spring", stiffness: 320, damping: 16, mass: 0.7 },
          },
          exit: {
            opacity: 0,
            y: -14,
            scale: 0.96,
            transition: { duration: 0.15, ease: EASE_IN },
          },
        },
        plate: {
          initial: { opacity: 0, y: 42, scaleY: 0.78, scaleX: 1.18, rotate: side * 10 },
          animate: {
            opacity: [0, 1, 1, 1, 1],
            y: [42, -36, 6, -2, 0],
            scaleY: [0.78, 1.14, 0.84, 1.03, 1],
            scaleX: [1.18, 0.88, 1.12, 0.98, 1],
            rotate: [side * 10, -side * 8, side * 4, -side * 1.5, 0],
          },
          transition: {
            duration: 0.84,
            times: [0, 0.32, 0.6, 0.82, 1],
            ease: [EASE_OUT, EASE_IN, EASE_OUT, EASE_IN_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            y: 24,
            scaleY: 0.68,
            rotate: order % 2 === 0 ? -12 : 12,
          },
          animate: { opacity: 1, y: 0, scaleY: 1, rotate: 0 },
          transition: pop(stagger(order, 0.2, 0.028), 560, 11.5, 0.68),
        }),
        meta: {
          initial: { opacity: 0, y: 12, scale: 0.88 },
          animate: { opacity: 1, y: 0, scale: 1 },
          transition: pop(0.46, 500, 12.5, 0.68),
        },
      };
    }

    case "skew": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, x: side * 40, skewX: side * 8 },
          center: {
            opacity: 1,
            x: 0,
            skewX: 0,
            transition: { type: "spring", stiffness: 280, damping: 15.5, mass: 0.8 },
          },
          exit: {
            opacity: 0,
            x: -side * 36,
            skewX: -side * 6,
            transition: { duration: 0.15, ease: EASE_IN },
          },
        },
        plate: {
          initial: {
            opacity: 0,
            x: side * 56,
            skewX: -side * 28,
            scaleX: 1.22,
            scaleY: 0.84,
            rotate: side * 6,
          },
          animate: { opacity: 1, x: 0, skewX: 0, scaleX: 1, scaleY: 1, rotate: 0 },
          transition: pop(0.02, 360, 12, 0.78),
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            x: side * (26 + (order % 4) * 4),
            skewX: -side * 32,
            scaleX: 1.16,
            y: 2,
          },
          animate: { opacity: 1, x: 0, skewX: 0, scaleX: 1, y: 0 },
          transition: pop(stagger(order, 0.18, 0.022), 420, 11.5, 0.68),
        }),
        meta: {
          initial: { opacity: 0, x: side * 26, skewX: -side * 18 },
          animate: { opacity: 1, x: 0, skewX: 0 },
          transition: pop(0.44, 420, 12.5, 0.68),
        },
      };
    }

    case "flip": {
      return {
        ...base,
        slide: {
          enter: {
            opacity: 0,
            rotateY: -side * 68,
            scale: 0.92,
            transformPerspective: 900,
          },
          center: {
            opacity: 1,
            rotateY: 0,
            scale: 1,
            transformPerspective: 900,
            transition: { type: "spring", stiffness: 320, damping: 17.5, mass: 0.72 },
          },
          exit: {
            opacity: 0,
            rotateY: side * 68,
            scale: 0.9,
            transformPerspective: 900,
            transition: { duration: 0.16, ease: EASE_IN },
          },
        },
        plate: {
          initial: {
            opacity: 0,
            rotateY: side * 170,
            rotate: -side * 12,
            scale: 0.65,
            transformPerspective: 900,
          },
          animate: {
            opacity: 1,
            rotateY: 0,
            rotate: 0,
            scale: 1,
            transformPerspective: 900,
          },
          transition: pop(0.02, 330, 14.5, 0.72),
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            rotateY: side * 96,
            y: 8,
            transformPerspective: 650,
          },
          animate: { opacity: 1, rotateY: 0, y: 0, transformPerspective: 650 },
          transition: pop(stagger(order, 0.2, 0.022), 540, 14, 0.68),
        }),
        meta: {
          initial: { opacity: 0, rotateX: 65, transformPerspective: 500 },
          animate: { opacity: 1, rotateX: 0, transformPerspective: 500 },
          transition: pop(0.46, 480, 14, 0.68),
        },
      };
    }

    case "shimmy": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, x: -side * 10 },
          center: {
            opacity: 1,
            x: 0,
            transition: { type: "spring", stiffness: 220, damping: 12, mass: 0.8 },
          },
          exit: {
            opacity: 0,
            x: side * 12,
            scale: 0.95,
            transition: { duration: 0.15, ease: EASE_IN },
          },
        },
        plate: {
          initial: { opacity: 0, x: side * 34, rotate: -side * 10, scale: 0.8 },
          animate: {
            opacity: [0, 1, 1, 1, 1],
            x: [side * 34, -side * 14, side * 8, -side * 3, 0],
            rotate: [-side * 10, side * 8, -side * 4, side * 1.5, 0],
            scale: [0.8, 1.05, 0.98, 1.01, 1],
          },
          transition: {
            duration: 0.86,
            times: [0, 0.32, 0.58, 0.8, 1],
            ease: [EASE_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            x: order % 2 === 0 ? side * 28 : -side * 28,
            rotate: order % 2 === 0 ? side * 14 : -side * 14,
            y: 4,
          },
          animate: { opacity: 1, x: 0, rotate: 0, y: 0 },
          transition: pop(stagger(order, 0.16, 0.026), 450, 10.2, 0.68),
        }),
        meta: {
          initial: { opacity: 0, x: side * 18 },
          animate: { opacity: 1, x: 0 },
          transition: pop(0.44, 440, 11.5, 0.68),
        },
      };
    }

    case "spin": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, rotate: -side * 3, scale: 0.92 },
          center: {
            opacity: 1,
            rotate: 0,
            scale: 1,
            transition: { duration: 0.44, ease: EASE_BACK },
          },
          exit: {
            opacity: 0,
            rotate: side * 3,
            scale: 0.9,
            transition: { duration: 0.15, ease: EASE_IN },
          },
        },
        plate: {
          initial: { opacity: 0, rotate: -side * 300, scale: 0.22 },
          animate: { opacity: 1, rotate: 0, scale: 1 },
          transition: pop(0.02, 270, 12.5, 0.78),
        },
        char: (order) => ({
          initial: { opacity: 0, rotate: side * 48, y: 12, scale: 0.55 },
          animate: { opacity: 1, rotate: 0, y: 0, scale: 1 },
          transition: pop(stagger(order, 0.2, 0.022), 540, 14, 0.68),
        }),
        meta: {
          initial: { opacity: 0, rotate: -side * 12, y: 8 },
          animate: { opacity: 1, rotate: 0, y: 0 },
          transition: pop(0.46, 520, 14, 0.68),
        },
      };
    }

    case "unfold": {
      return {
        ...base,
        slide: {
          enter: {
            opacity: 0,
            rotateX: side * 18,
            y: 10,
            scale: 0.96,
            transformPerspective: 1000,
          },
          center: {
            opacity: 1,
            rotateX: 0,
            y: 0,
            scale: 1,
            transformPerspective: 1000,
            transition: { type: "spring", stiffness: 260, damping: 15, mass: 0.8 },
          },
          exit: {
            opacity: 0,
            rotateX: -side * 20,
            scale: 0.92,
            transformPerspective: 1000,
            transition: { duration: 0.15, ease: EASE_IN },
          },
        },
        plate: {
          initial: {
            opacity: 0,
            scaleY: 0.08,
            scaleX: 1.2,
            rotateX: 55,
            y: 12,
            transformPerspective: 600,
          },
          animate: {
            opacity: 1,
            scaleY: 1,
            scaleX: 1,
            rotateX: 0,
            y: 0,
            transformPerspective: 600,
          },
          transition: pop(0.02, 310, 10.5, 0.78),
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            scaleY: 0.04,
            scaleX: 1.28,
            rotateX: 50,
            y: 10,
            transformPerspective: 500,
          },
          animate: {
            opacity: 1,
            scaleY: 1,
            scaleX: 1,
            rotateX: 0,
            y: 0,
            transformPerspective: 500,
          },
          transition: pop(stagger(order, 0.18, 0.026), 480, 11, 0.68),
        }),
        meta: {
          initial: { opacity: 0, scaleY: 0.2, rotateX: 35, transformPerspective: 400 },
          animate: { opacity: 1, scaleY: 1, rotateX: 0, transformPerspective: 400 },
          transition: pop(0.44, 460, 13, 0.68),
        },
      };
    }

    case "bounce": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, x: side * 64 },
          center: {
            opacity: 1,
            x: 0,
            transition: { type: "spring", stiffness: 320, damping: 14, mass: 0.78 },
          },
          exit: {
            opacity: 0,
            x: -side * 56,
            transition: { duration: 0.15, ease: EASE_IN },
          },
        },
        plate: {
          initial: {
            opacity: 0,
            x: side * 88,
            y: -18,
            rotate: side * 20,
            scaleX: 0.84,
            scaleY: 1.16,
          },
          animate: {
            opacity: [0, 1, 1, 1, 1],
            x: [side * 88, side * 46, side * 16, -side * 5, 0],
            y: [-18, -46, 5, -7, 0],
            rotate: [side * 20, -side * 9, side * 4, -side * 1.5, 0],
            scaleX: [0.84, 0.94, 1.16, 0.98, 1],
            scaleY: [1.16, 1.06, 0.84, 1.02, 1],
          },
          transition: {
            duration: 0.94,
            times: [0, 0.3, 0.6, 0.82, 1],
            ease: [EASE_OUT, EASE_IN, EASE_OUT, EASE_IN_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            y: -28 - (order % 3) * 8,
            x: side * 14,
            scaleY: 1.18,
            rotate: order % 2 === 0 ? -10 : 10,
          },
          animate: { opacity: 1, y: 0, x: 0, scaleY: 1, rotate: 0 },
          transition: pop(stagger(order, 0.2, 0.028), 380, 9, 0.68),
        }),
        meta: {
          initial: { opacity: 0, y: -12 },
          animate: { opacity: 1, y: 0 },
          transition: pop(0.46, 400, 10, 0.68),
        },
      };
    }

    case "peek": {
      return {
        ...base,
        slide: {
          enter: {
            opacity: 1,
            clipPath: side >= 0 ? "inset(0 100% 0 0)" : "inset(0 0 0 100%)",
          },
          center: {
            opacity: 1,
            clipPath: "inset(0 0% 0 0%)",
            transition: { duration: 0.48, ease: EASE_OUT },
          },
          exit: { opacity: 0, scale: 0.96, transition: { duration: 0.13, ease: EASE_IN } },
        },
        plate: {
          initial: { opacity: 0, x: -side * 44, rotate: side * 16, scale: 0.74 },
          animate: { opacity: 1, x: 0, rotate: 0, scale: 1 },
          transition: pop(0.06, 480, 13.5, 0.72),
        },
        char: (order) => ({
          initial: { opacity: 0, y: 20, x: -side * 8, rotate: side * 10 },
          animate: { opacity: 1, y: 0, x: 0, rotate: 0 },
          transition: pop(stagger(order, 0.14, 0.02), 580, 13, 0.68),
        }),
        meta: {
          initial: { opacity: 0, x: side * 16 },
          animate: { opacity: 1, x: 0 },
          transition: pop(0.42, 500, 13, 0.68),
        },
      };
    }

    case "pulse": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, scale: 0.9 },
          center: { opacity: 1, scale: 1, transition: { duration: 0.12, ease: "linear" } },
          exit: { opacity: 0, scale: 0.9, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: { opacity: 0, scale: 0.5 },
          animate: {
            opacity: [0, 1, 1, 1, 1, 1],
            scale: [0.5, 1.18, 0.9, 1.12, 0.96, 1],
          },
          transition: {
            duration: 0.96,
            times: [0, 0.22, 0.4, 0.58, 0.76, 1],
            ease: [EASE_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_OUT],
          },
        },
        char: (order) => ({
          initial: { opacity: 0, scale: 0.45 },
          animate: { opacity: [0, 1, 1, 1, 1], scale: [0.45, 1.14, 0.92, 1.07, 1] },
          transition: {
            duration: 0.74,
            times: [0, 0.28, 0.5, 0.74, 1],
            ease: [EASE_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_OUT],
            delay: 0.24 + Math.min(order * 0.028, 0.28),
          },
        }),
        meta: {
          initial: { opacity: 0, scale: 0.55 },
          animate: { opacity: [0, 1, 1, 1, 1], scale: [0.55, 1.12, 0.95, 1.04, 1] },
          transition: {
            duration: 0.8,
            times: [0, 0.32, 0.54, 0.78, 1],
            ease: [EASE_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_OUT],
            delay: 0.42,
          },
        },
      };
    }

    case "stretch": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0 },
          center: { opacity: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, scale: 0.92, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: { opacity: 0, scaleX: 0.36, scaleY: 2.05, rotate: -side * 10, y: 10 },
          animate: {
            opacity: [0, 1, 1, 1],
            scaleX: [0.36, 1.3, 0.9, 1],
            scaleY: [2.05, 0.68, 1.1, 1],
            rotate: [-side * 10, side * 4, -side * 1.5, 0],
            y: [10, -4, 1, 0],
          },
          transition: {
            duration: 0.88,
            times: [0, 0.32, 0.62, 1],
            ease: [EASE_OUT, EASE_IN_OUT, EASE_OUT],
          },
        },
        char: (order) => ({
          initial: { opacity: 0, scaleX: 0.5, scaleY: 2.18, y: 8 },
          animate: { opacity: 1, scaleX: 1, scaleY: 1, y: 0 },
          transition: pop(stagger(order, 0.18, 0.024), 460, 12, 0.76),
        }),
        meta: {
          initial: { opacity: 0, scaleX: 0.8, scaleY: 1.9 },
          animate: { opacity: 1, scaleX: 1, scaleY: 1 },
          transition: pop(0.44, 440, 11.8, 0.72),
        },
      };
    }

    case "tilt": {
      return {
        ...base,
        slide: {
          enter: {
            opacity: 0,
            rotateX: side * 42,
            y: 18,
            scale: 0.94,
            transformPerspective: 1000,
          },
          center: {
            opacity: 1,
            rotateX: 0,
            y: 0,
            scale: 1,
            transformPerspective: 1000,
            transition: { type: "spring", stiffness: 240, damping: 16, mass: 0.78 },
          },
          exit: {
            opacity: 0,
            rotateX: -side * 30,
            scale: 0.92,
            transformPerspective: 1000,
            transition: { duration: 0.15, ease: EASE_IN },
          },
        },
        plate: {
          initial: {
            opacity: 0,
            rotateX: side * 105,
            scale: 0.66,
            y: 16,
            transformPerspective: 650,
          },
          animate: { opacity: 1, rotateX: 0, scale: 1, y: 0, transformPerspective: 650 },
          transition: pop(0.02, 330, 13.5, 0.78),
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            rotateX: side * 85,
            y: 12,
            scale: 0.68,
            transformPerspective: 600,
          },
          animate: { opacity: 1, rotateX: 0, y: 0, scale: 1, transformPerspective: 600 },
          transition: pop(stagger(order, 0.18, 0.024), 470, 13.5, 0.68),
        }),
        meta: {
          initial: { opacity: 0, rotateX: side * 65, y: 10, transformPerspective: 500 },
          animate: { opacity: 1, rotateX: 0, y: 0, transformPerspective: 500 },
          transition: pop(0.44, 460, 14, 0.68),
        },
      };
    }

    case "bob": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0 },
          center: { opacity: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: {
            opacity: 0,
            y: -12,
            scale: 0.95,
            transition: { duration: 0.15, ease: EASE_IN },
          },
        },
        plate: {
          initial: { opacity: 0, y: 32, rotate: -side * 6, scale: 0.78 },
          animate: { opacity: 1, y: 0, rotate: 0, scale: 1 },
          transition: pop(0.03, 280, 9.2, 0.78),
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            y: 24 + (order % 3) * 8,
            x: order % 2 === 0 ? -3 : 3,
            rotate: order % 2 === 0 ? -4.5 : 4.5,
          },
          animate: { opacity: 1, y: 0, x: 0, rotate: 0 },
          transition: pop(0.14 + Math.min(order * 0.032, 0.34), 360, 9, 0.72),
        }),
        meta: {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: pop(0.48, 380, 10, 0.68),
        },
      };
    }

    case "iris": {
      return {
        ...base,
        slide: {
          enter: { opacity: 1, clipPath: "circle(0% at 50% 50%)" },
          center: {
            opacity: 1,
            clipPath: "circle(150% at 50% 50%)",
            transition: { duration: 0.5, ease: EASE_OUT },
          },
          exit: { opacity: 0, scale: 0.9, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: { opacity: 0, scale: 0.4, rotate: -side * 28 },
          animate: { opacity: 1, scale: 1, rotate: 0 },
          transition: pop(0.08, 420, 12.5, 0.72),
        },
        char: (order) => ({
          initial: { opacity: 0, scale: 0.45, y: 6 },
          animate: { opacity: 1, scale: 1, y: 0 },
          transition: pop(stagger(order, 0.18, 0.02), 520, 13, 0.68),
        }),
        meta: {
          initial: { opacity: 0, scale: 0.55, y: 6 },
          animate: { opacity: 1, scale: 1, y: 0 },
          transition: pop(0.44, 460, 13, 0.68),
        },
      };
    }

    case "somersault": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, scale: 0.95 },
          center: { opacity: 1, scale: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, scale: 0.92, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: {
            opacity: 0,
            x: -side * 30,
            y: 10,
            rotate: -side * 340,
            scale: 0.84,
          },
          animate: {
            opacity: [0, 1, 1, 1, 1, 1],
            x: [-side * 30, -side * 34, side * 8, side * 18, -side * 2, 0],
            y: [10, 4, -48, -22, 7, 0],
            rotate: [-side * 340, -side * 270, -side * 90, side * 14, -side * 5, 0],
            scale: [0.84, 0.88, 1.02, 0.95, 1.06, 1],
          },
          transition: {
            duration: 0.96,
            times: [0, 0.14, 0.42, 0.66, 0.84, 1],
            ease: [EASE_OUT, EASE_IN_OUT, EASE_IN, EASE_OUT, EASE_IN_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            x: -side * (30 + (order % 4) * 3),
            y: 6,
            rotate: -side * 16,
            scaleX: 1.18,
            scaleY: 0.86,
          },
          animate: { opacity: 1, x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 },
          transition: pop(stagger(order, 0.42, 0.02), 660, 13.5, 0.62),
        }),
        meta: {
          initial: { opacity: 0, x: -side * 26, rotate: -side * 6, scale: 0.88 },
          animate: { opacity: 1, x: 0, rotate: 0, scale: 1 },
          transition: pop(0.64, 580, 13, 0.68),
        },
      };
    }
    case "shove": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, x: side * 8 },
          center: { opacity: 1, x: 0, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, x: -side * 10, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: {
            opacity: 0,
            x: -side * 26,
            y: 4,
            rotate: -side * 10,
            scaleX: 0.86,
            scaleY: 1.12,
          },
          animate: {
            opacity: [0, 1, 1, 1, 1, 1],
            x: [-side * 26, -side * 40, side * 22, side * 7, -side * 2, 0],
            y: [4, 9, -3, 1, 0, 0],
            rotate: [-side * 10, -side * 20, side * 14, side * 4, -side * 1.2, 0],
            scaleX: [0.86, 0.76, 1.24, 1.04, 0.98, 1],
            scaleY: [1.12, 1.28, 0.82, 0.97, 1.015, 1],
          },
          transition: {
            duration: 0.9,
            times: [0, 0.22, 0.42, 0.6, 0.8, 1],
            ease: [EASE_OUT, EASE_IN, EASE_OUT, EASE_IN_OUT, EASE_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            x: -side * (34 + (order % 3) * 4),
            y: 4,
            rotate: -side * 10,
            scaleX: 1.26,
            scaleY: 0.78,
          },
          animate: { opacity: 1, x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 },
          transition: pop(stagger(order, 0.42, 0.022), 680, 12.5, 0.58),
        }),
        meta: {
          initial: { opacity: 0, x: -side * 28, y: 3, scaleX: 1.2, scaleY: 0.84 },
          animate: { opacity: 1, x: 0, y: 0, scaleX: 1, scaleY: 1 },
          transition: pop(0.6, 580, 12, 0.64),
        },
      };
    }
    case "domino": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0 },
          center: { opacity: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, scale: 0.94, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: { opacity: 0, x: -side * 22, y: 2, rotate: -side * 46, scale: 0.92 },
          animate: {
            opacity: [0, 1, 1, 1, 1, 1],
            x: [-side * 22, -side * 18, side * 8, side * 3, -side * 1, 0],
            y: [2, 0, 3, -1, 0, 0],
            rotate: [-side * 46, -side * 38, side * 48, -side * 12, side * 4, 0],
            scale: [0.92, 0.94, 1.01, 0.98, 1, 1],
          },
          transition: {
            duration: 0.84,
            times: [0, 0.18, 0.44, 0.64, 0.82, 1],
            ease: [EASE_IN, EASE_OUT, EASE_IN, EASE_OUT, EASE_IN_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            x: -side * 4,
            y: 3,
            rotate: side * (30 + (order % 3) * 4),
            scaleY: 0.92,
          },
          animate: { opacity: 1, x: 0, y: 0, rotate: 0, scaleY: 1 },
          transition: pop(0.34 + Math.min(order * 0.045, 0.42), 640, 13, 0.64),
        }),
        meta: {
          initial: { opacity: 0, x: -side * 8, rotate: side * 24, scaleY: 0.88 },
          animate: { opacity: 1, x: 0, rotate: 0, scaleY: 1 },
          transition: pop(0.66, 600, 13, 0.66),
        },
      };
    }
    case "slingshot": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, x: side * 10 },
          center: { opacity: 1, x: 0, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, x: -side * 12, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: {
            opacity: 0,
            x: -side * 30,
            y: 4,
            rotate: -side * 8,
            scaleX: 0.8,
            scaleY: 1.26,
          },
          animate: {
            opacity: [0, 1, 1, 1, 1, 1],
            x: [-side * 30, -side * 46, side * 20, side * 5, -side * 1.5, 0],
            y: [4, 9, -5, 0, 0, 0],
            rotate: [-side * 8, -side * 18, side * 18, side * 5, -side * 1.5, 0],
            scaleX: [0.8, 0.7, 1.3, 0.99, 1.02, 1],
            scaleY: [1.26, 1.38, 0.74, 1.02, 0.98, 1],
          },
          transition: {
            duration: 0.84,
            times: [0, 0.3, 0.46, 0.64, 0.82, 1],
            ease: [EASE_OUT, EASE_IN, EASE_OUT, EASE_IN_OUT, EASE_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            x: -side * (32 + (order % 3) * 5),
            y: 4,
            rotate: -side * 12,
            scaleX: 1.34,
            scaleY: 0.68,
          },
          animate: { opacity: 1, x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 },
          transition: pop(stagger(order, 0.36, 0.018), 680, 11, 0.54),
        }),
        meta: {
          initial: { opacity: 0, x: -side * 36, scaleX: 1.24, scaleY: 0.8 },
          animate: { opacity: 1, x: 0, scaleX: 1, scaleY: 1 },
          transition: pop(0.56, 640, 11, 0.56),
        },
      };
    }
    case "sweep": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, x: side * 6 },
          center: { opacity: 1, x: 0, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, x: -side * 8, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: {
            opacity: 0,
            x: -side * 30,
            y: 10,
            rotate: -side * 30,
            scaleX: 0.82,
            scaleY: 1.16,
          },
          animate: {
            opacity: [0, 1, 1, 1, 1, 1],
            x: [-side * 30, -side * 14, side * 24, side * 8, -side * 2, 0],
            y: [10, -10, 6, -2, 0, 0],
            rotate: [-side * 30, -side * 10, side * 32, side * 10, -side * 3, 0],
            scaleX: [0.82, 1, 1.1, 1.02, 1, 1],
            scaleY: [1.16, 1, 0.9, 1, 1, 1],
          },
          transition: {
            duration: 0.92,
            times: [0, 0.24, 0.52, 0.72, 0.88, 1],
            ease: [EASE_OUT, EASE_IN_OUT, EASE_IN_OUT, EASE_OUT, EASE_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            x: -side * (30 + Math.min(order, 4) * 2),
            y: 3,
            rotate: -side * 6,
            skewX: -side * 14,
            scaleX: 1.12,
            scaleY: 0.9,
          },
          animate: { opacity: 1, x: 0, y: 0, rotate: 0, skewX: 0, scaleX: 1, scaleY: 1 },
          transition: pop(stagger(order, 0.28, 0.018), 640, 14, 0.66),
        }),
        meta: {
          initial: { opacity: 0, x: -side * 30, skewX: -side * 16, scaleX: 1.16 },
          animate: { opacity: 1, x: 0, skewX: 0, scaleX: 1 },
          transition: pop(0.52, 560, 13.5, 0.68),
        },
      };
    }
    case "cartwheel": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, scale: 0.96 },
          center: { opacity: 1, scale: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, scale: 0.92, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: {
            opacity: 0,
            x: -side * 18,
            y: 10,
            rotate: -side * 16,
            rotateY: side * 360,
            scale: 0.76,
            transformPerspective: 760,
          },
          animate: {
            opacity: [0, 1, 1, 1, 1, 1],
            x: [-side * 18, -side * 8, side * 10, side * 6, -side * 1, 0],
            y: [10, -42, -28, 7, -2, 0],
            rotate: [-side * 16, side * 20, side * 12, -side * 5, side * 1.5, 0],
            rotateY: [side * 360, side * 250, side * 80, -side * 14, side * 4, 0],
            scale: [0.76, 0.94, 1.03, 0.96, 1.02, 1],
            transformPerspective: 760,
          },
          transition: {
            duration: 0.92,
            times: [0, 0.24, 0.5, 0.72, 0.88, 1],
            ease: [EASE_OUT, EASE_IN_OUT, EASE_IN, EASE_OUT, EASE_IN_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            x: -side * (14 + (order % 2) * 5),
            y: 4,
            rotate: side * 4,
            rotateY: side * 110,
            scale: 0.62,
            transformPerspective: 620,
          },
          animate: {
            opacity: 1,
            x: 0,
            y: 0,
            rotate: 0,
            rotateY: 0,
            scale: 1,
            transformPerspective: 620,
          },
          transition: pop(stagger(order, 0.42, 0.024), 560, 13, 0.68),
        }),
        meta: {
          initial: {
            opacity: 0,
            x: -side * 12,
            rotateY: side * 85,
            scale: 0.9,
            transformPerspective: 500,
          },
          animate: { opacity: 1, x: 0, rotateY: 0, scale: 1, transformPerspective: 500 },
          transition: pop(0.64, 560, 13, 0.68),
        },
      };
    }
    case "kick": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, y: 10 },
          center: { opacity: 1, y: 0, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, y: -8, scale: 0.96, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: {
            opacity: 0,
            x: -side * 18,
            y: 24,
            rotate: -side * 18,
            scaleX: 1.18,
            scaleY: 0.74,
          },
          animate: {
            opacity: [0, 1, 1, 1, 1, 1],
            x: [-side * 18, -side * 24, side * 14, side * 6, -side * 2, 0],
            y: [24, 30, -38, -14, 5, 0],
            rotate: [-side * 18, -side * 28, side * 24, side * 10, -side * 2.5, 0],
            scaleX: [1.18, 1.26, 0.82, 0.95, 1.02, 1],
            scaleY: [0.74, 0.68, 1.28, 1.1, 0.97, 1],
          },
          transition: {
            duration: 0.88,
            times: [0, 0.2, 0.4, 0.6, 0.8, 1],
            ease: [EASE_OUT, EASE_IN, EASE_OUT, EASE_IN, EASE_OUT],
          },
        },
        char: (order) => ({
          initial: {
            opacity: 0,
            x: -side * 8,
            y: 40 + (order % 3) * 6,
            rotate: side * (16 + (order % 2) * 8),
            scaleX: 1.1,
            scaleY: 0.66,
          },
          animate: { opacity: 1, x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1 },
          transition: pop(stagger(order, 0.38, 0.024), 700, 11.5, 0.6),
        }),
        meta: {
          initial: { opacity: 0, y: 26, scaleY: 0.72 },
          animate: { opacity: 1, y: 0, scaleY: 1 },
          transition: pop(0.58, 620, 12, 0.64),
        },
      };
    }
    case "catapult": {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, scale: 0.95 },
          center: { opacity: 1, scale: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: { opacity: 0, scale: 0.92, transition: { duration: 0.14, ease: EASE_IN } },
        },
        plate: {
          initial: {
            opacity: 0,
            x: 0,
            y: 28,
            rotate: -side * 24,
            scaleX: 1.28,
            scaleY: 0.58,
          },
          animate: {
            opacity: [0, 1, 1, 1, 1, 1],
            x: [0, -side * 4, side * 8, side * 2, 0, 0],
            y: [28, 34, -26, 6, -2, 0],
            rotate: [-side * 24, -side * 34, side * 28, -side * 8, side * 2.5, 0],
            scaleX: [1.28, 1.38, 0.82, 1.08, 0.99, 1],
            scaleY: [0.58, 0.48, 1.24, 0.92, 1.02, 1],
          },
          transition: {
            duration: 0.9,
            times: [0, 0.2, 0.46, 0.7, 0.86, 1],
            ease: [EASE_OUT, EASE_IN, EASE_OUT, EASE_IN, EASE_OUT],
          },
        },
        char: (order) => {
          const start = 44 + (order % 3) * 5;
          const dx = 8 + (order % 2) * 4;
          return {
            initial: {
              opacity: 0,
              x: -side * dx,
              y: start,
              rotate: -side * 140,
              scaleX: 1.12,
              scaleY: 0.68,
            },
            animate: {
              opacity: [0, 1, 1, 1, 1, 1],
              x: [-side * dx, -side * 5, side * 4, side, 0, 0],
              y: [start, 20, -24, 6, -1.5, 0],
              rotate: [-side * 140, -side * 80, side * 28, side * 7, -side * 2, 0],
              scaleX: [1.12, 0.95, 1, 1.02, 1, 1],
              scaleY: [0.68, 1.06, 1, 0.96, 1, 1],
            },
            transition: {
              duration: 0.78,
              times: [0, 0.28, 0.56, 0.76, 0.9, 1],
              ease: [EASE_OUT, EASE_OUT, EASE_IN, EASE_OUT, EASE_OUT],
              delay: stagger(order, 0.36, 0.024),
            },
          };
        },
        meta: {
          initial: { opacity: 0, y: 28, rotate: -side * 20, scaleY: 0.72 },
          animate: { opacity: 1, y: 0, rotate: 0, scaleY: 1 },
          transition: pop(0.58, 560, 11.5, 0.64),
        },
      };
    }

    case "burst":
    default: {
      return {
        ...base,
        slide: {
          enter: { opacity: 0, scale: 0.94 },
          center: { opacity: 1, scale: 1, transition: { duration: 0.1, ease: "linear" } },
          exit: {
            opacity: 0,
            scale: 0.86,
            rotate: side * 2,
            transition: { duration: 0.14, ease: EASE_IN },
          },
        },
        plate: {
          initial: { opacity: 0, scale: 0.1, rotate: -side * 50 },
          animate: { opacity: 1, scale: 1, rotate: 0 },
          transition: pop(0.02, 420, 12.5, 0.66),
        },
        char: (order) => {
          const dir = order % 2 === 0 ? 1 : -1;
          return {
            initial: {
              opacity: 0,
              x: dir * (18 + (order % 4) * 7),
              y: (order % 3 === 0 ? -22 : 18) + (order % 2) * 4,
              rotate: dir * (14 + (order % 5) * 5),
              scale: 0.28,
            },
            animate: { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 },
            transition: pop(stagger(order, 0.14, 0.018), 560, 13.5, 0.64),
          };
        },
        meta: {
          initial: { opacity: 0, scale: 0.5, y: 8 },
          animate: { opacity: 1, scale: 1, y: 0 },
          transition: pop(0.36, 500, 12.5, 0.68),
        },
      };
    }
  }
}
