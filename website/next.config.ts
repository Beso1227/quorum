import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// GitHub Pages serves a project site from /<repo>. Locally the base path is empty.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const root = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  assetPrefix: basePath || undefined,
  images: {
    unoptimized: true,
  },
  turbopack: {
    root,
  },
  reactStrictMode: true,
};

export default nextConfig;
