/**
 * Display-synced animation clock tuned for 144 Hz.
 *
 * `requestAnimationFrame` already fires once per display refresh — 144 times
 * per second on a 144 Hz monitor — and CSS animations/transitions and Motion
 * use the same browser refresh clock. Sharing one rAF loop for the site's
 * canvas, brand-mark and smooth-scroll animations keeps every JS-driven layer
 * in lockstep without any 60 Hz timer fallback. Timing is delta-based, so the
 * same motion plays at the same speed on 60, 120, 144 or faster displays.
 */
export const TARGET_REFRESH_HZ = 144;
export const TARGET_FRAME_MS = 1000 / TARGET_REFRESH_HZ;

// Clamp only long pauses (tab switch / breakpoint) so physics never jumps.
const MAX_FRAME_MS = 50;

export type FrameCallback = (now: number, dt: number) => void;

const callbacks = new Set<FrameCallback>();
let rafId = 0;
let last = 0;

function tick(now: number) {
  const dt = Math.min(MAX_FRAME_MS, last ? now - last : TARGET_FRAME_MS);
  last = now;
  rafId = callbacks.size ? requestAnimationFrame(tick) : 0;
  callbacks.forEach((callback) => callback(now, dt));
  if (!callbacks.size && rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
    last = 0;
  }
}

export function onAnimationFrame(callback: FrameCallback): () => void {
  if (callbacks.size === 0) {
    last = 0;
    rafId = requestAnimationFrame(tick);
  }
  callbacks.add(callback);
  return () => {
    callbacks.delete(callback);
    if (callbacks.size === 0 && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      last = 0;
    }
  };
}
