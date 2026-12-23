import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Prefix a /public asset path with the deployment basePath. */
export function asset(path: string) {
  return `${basePath}${path}`;
}

export const GITHUB_URL = "https://github.com/Beso1227/quorum";
export const REPO_BLOB = `${GITHUB_URL}/blob/main`;
/** Canonical origin + basePath. Override at build time via NEXT_PUBLIC_SITE_URL. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://beso1227.github.io/quorum"
).replace(/\/+$/, "");

/**
 * Serialize structured data for an inline <script type="application/ld+json">.
 * Escaping `<`, `>`, `&` and line separators keeps the payload from ever
 * closing the script tag or breaking older JS parsers.
 */
export function jsonLdString(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
