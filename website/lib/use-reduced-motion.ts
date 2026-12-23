"use client";

import { useEffect, useState } from "react";

/**
 * Reduced-motion preference that stays `false` on the server and during
 * hydration, then updates after mount. This keeps server and client markup
 * identical (no hydration mismatch for reduced-motion visitors) while every
 * animation still respects the preference as soon as effects run.
 */
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return reduced;
}
