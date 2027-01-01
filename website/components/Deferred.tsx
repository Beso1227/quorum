"use client";

import dynamic from "next/dynamic";

// Decorative/interactive layers that must not block first paint: their JS
// loads after hydration while the hero text already renders from static HTML.
const InteractiveBackground = dynamic(() => import("@/components/InteractiveBackground"), {
  ssr: false,
});

const CustomCursor = dynamic(() => import("@/components/ui/CustomCursor"), {
  ssr: false,
});

export function DeferredBackground() {
  return <InteractiveBackground />;
}

export function DeferredCursor() {
  return <CustomCursor />;
}
