import { chromium } from "file:///C:/Users/bhany/AppData/Roaming/npm/node_modules/rea-agents/node_modules/playwright-core/index.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const publicDir = path.join(root, "website/public");
const badgesDir = path.join(root, ".github/badges");

const inner = (scale = 1) => `
  <g transform="translate(24 24) scale(${scale}) translate(-24 -24)">
    <rect x="10" y="10" width="6" height="6" rx="1" fill="#f7f5f0"/>
    <rect x="21" y="21" width="6" height="6" rx="1" fill="#f7f5f0"/>
    <rect x="32" y="32" width="6" height="6" rx="1" fill="#f7f5f0"/>
    <rect x="32.5" y="10.5" width="5" height="5" rx="0.75" fill="none" stroke="#c9c0ad" stroke-opacity="0.45" stroke-width="1"/>
    <rect x="10.5" y="32.5" width="5" height="5" rx="0.75" fill="none" stroke="#c9c0ad" stroke-opacity="0.45" stroke-width="1"/>
  </g>`;

// Rounded crest used by the header/footer; CSS ring supplies the hairline border.
const crestSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="6" fill="#2b2622"/>${inner(1.08)}</svg>`;

// Pixel-tuned 32px favicon, with transparent rounded corners.
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect x="0.5" y="0.5" width="31" height="31" rx="5.5" fill="#2b2622" stroke="#514942"/>
  <rect x="7" y="7" width="4" height="4" rx="0.75" fill="#f7f5f0"/>
  <rect x="14" y="14" width="4" height="4" rx="0.75" fill="#f7f5f0"/>
  <rect x="21" y="21" width="4" height="4" rx="0.75" fill="#f7f5f0"/>
  <rect x="21.5" y="7.5" width="3" height="3" rx="0.5" fill="none" stroke="#c9c0ad" stroke-opacity="0.55"/>
  <rect x="7.5" y="21.5" width="3" height="3" rx="0.5" fill="none" stroke="#c9c0ad" stroke-opacity="0.55"/>
</svg>`;

// Full-bleed app icon: opaque canvas, no border, larger mark.
const appIconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#2b2622"/>${inner(1.2)}</svg>`;

const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const ctx = await browser.newContext({ deviceScaleFactor: 1 });
const page = await ctx.newPage();

async function renderSvg(svg, size, outPath, transparent) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<!doctype html><html><head><style>html,body{margin:0;padding:0;background:${transparent ? "transparent" : "#2b2622"};overflow:hidden}svg{display:block;width:${size}px;height:${size}px}</style></head><body>${svg}</body></html>`
  );
  await page.screenshot({ path: outPath, omitBackground: transparent });
}

await renderSvg(crestSvg, 128, path.join(publicDir, "crest.png"), true);
await renderSvg(faviconSvg, 32, path.join(publicDir, "favicon-32.png"), true);
await renderSvg(appIconSvg, 180, path.join(publicDir, "apple-touch-icon.png"), false);
await renderSvg(appIconSvg, 192, path.join(publicDir, "icon-192.png"), false);
await renderSvg(appIconSvg, 512, path.join(publicDir, "icon-512.png"), false);
await renderSvg(appIconSvg, 512, path.join(badgesDir, "icon.png"), false);

// Render the OG card from the local HTML source with self-hosted fonts.
const ogPage = await ctx.newPage();
const errs = [];
ogPage.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
ogPage.on("pageerror", (e) => errs.push("PAGEERROR " + e.message));
await ogPage.setViewportSize({ width: 1200, height: 630 });
await ogPage.goto(pathToFileURL(path.join(here, "quorum-og.html")).href, { waitUntil: "networkidle" });
await ogPage.evaluate(() => document.fonts.ready);
await ogPage.waitForTimeout(250);
const metrics = await ogPage.evaluate(() => {
  const og = document.querySelector(".og").getBoundingClientRect();
  const left = document.querySelector(".left");
  const right = document.querySelector(".right");
  return {
    og: { w: Math.round(og.width), h: Math.round(og.height) },
    leftScroll: { h: left.scrollHeight, ch: left.clientHeight },
    rightScroll: { h: right.scrollHeight, ch: right.clientHeight },
    fonts: [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`),
  };
});
await ogPage.screenshot({ path: path.join(publicDir, "og.png") });
// Same card at 1280x640 for the repository social preview.
await ogPage.setViewportSize({ width: 1280, height: 640 });
await ogPage.evaluate(() => {
  document.body.style.zoom = "";
  const og = document.querySelector(".og");
  og.style.transformOrigin = "top left";
  og.style.transform = "scale(1.0666667, 1.015873)";
});
await ogPage.waitForTimeout(120);
const socialPreviewPng = path.join(badgesDir, "social-preview.png");
await ogPage.screenshot({ path: socialPreviewPng });
// Keep the SVG wrapper in step with the PNG (some surfaces only accept SVG).
const socialPreviewBase64 = fs.readFileSync(socialPreviewPng).toString("base64");
fs.writeFileSync(
  path.join(badgesDir, "social-preview.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1280" height="640" viewBox="0 0 1280 640" role="img" aria-label="Quorum - AI Engineering Review Board">\n  <image width="1280" height="640" href="data:image/png;base64,${socialPreviewBase64}"/>\n</svg>\n`
);

console.log(JSON.stringify({ errs, metrics }));
await browser.close();
