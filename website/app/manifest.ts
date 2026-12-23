import type { MetadataRoute } from "next";
import { asset } from "@/lib/utils";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: asset("/"),
    name: "Quorum — AI Engineering Review Board",
    short_name: "Quorum",
    description:
      "Turn your AI coding agent into a senior engineering review board with whole-product audits, evidence-backed findings and honest scores.",
    start_url: asset("/"),
    scope: asset("/"),
    display: "standalone",
    lang: "en",
    categories: ["developer", "productivity", "utilities"],
    background_color: "#2b2622",
    theme_color: "#2b2622",
    icons: [
      {
        src: asset("/icon-192.png"),
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: asset("/icon-512.png"),
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
