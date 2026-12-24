import { chromium } from "file:///C:/Users/bhany/AppData/Roaming/npm/node_modules/rea-agents/node_modules/playwright-core/index.mjs";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const source = path.join(here, "quorum-banner.html");
const outGif = path.join(root, ".github", "badges", "banner.gif");
const poster = path.join(here, "banner-poster.png");
const framesDir = path.join(os.tmpdir(), "quorum-banner-frames");

const WIDTH = 1200;
const HEIGHT = 320;
const DURATION = 5; // seconds, matches the loop in quorum-banner.html
// GIF stores frame delays in centiseconds, and browsers clamp 1cs (10ms)
// frames to 100ms. 50fps (2cs) is the highest uniform rate GIF plays back
// reliably; a 60fps GIF stutters because its 1cs frames get clamped.
const FPS = 50;

fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
});
const ctx = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(pathToFileURL(source).href, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(150);

const total = DURATION * FPS;
for (let i = 0; i < total; i++) {
  await page.evaluate((t) => window.setFrame(t), i / FPS);
  const file = path.join(framesDir, `frame-${String(i + 1).padStart(3, "0")}.png`);
  await page.screenshot({ path: file });
  if (i === 0) fs.copyFileSync(file, poster);
}
await browser.close();

const ffmpeg = process.env.FFMPEG || "ffmpeg";
const args = [
  "-y", "-hide_banner", "-loglevel", "error",
  "-framerate", String(FPS),
  "-i", path.join(framesDir, "frame-%03d.png"),
  "-filter_complex",
  "[0:v]split[a][b];[a]palettegen=max_colors=128:stats_mode=diff:reserve_transparent=0[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
  "-loop", "0",
  outGif,
];
const result = spawnSync(ffmpeg, args, { stdio: "inherit" });
if (result.status !== 0) {
  console.error("ffmpeg failed with status", result.status);
  process.exit(result.status ?? 1);
}
const bytes = fs.statSync(outGif).size;
console.log(JSON.stringify({ outGif, poster, frames: total, fps: FPS, bytes }));
