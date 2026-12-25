"use client";

import { useEffect, useRef } from "react";
import { onAnimationFrame, TARGET_FRAME_MS } from "@/lib/motion-clock";

type RGB = [number, number, number];

interface Dot {
  x: number;
  y: number;
  drawX: number;
  drawY: number;
  phase: number;
}

interface Particle {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  twinkle: number;
  color: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  alpha: number;
  color: number;
}

interface Ring {
  x: number;
  y: number;
  age: number;
  life: number;
}

interface Palette {
  ink: RGB;
  ember: RGB;
  gold: RGB;
  rose: RGB;
}

const TAU = Math.PI * 2;
const POINTER_RADIUS = 235;
const POINTER_RADIUS_SQ = POINTER_RADIUS * POINTER_RADIUS;
const MAX_DPR = 2;
// Speeds below are authored per 60 Hz reference step and scaled by dt, so the
// motion is identical at 60, 120, 144 or any other display refresh rate.
const REFERENCE_STEP_MS = 1000 / 60;

function parseColor(value: string, fallback: RGB): RGB {
  const text = value.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const raw = hex[1];
    if (raw.length === 3) {
      return [
        parseInt(raw[0] + raw[0], 16),
        parseInt(raw[1] + raw[1], 16),
        parseInt(raw[2] + raw[2], 16),
      ];
    }
    return [
      parseInt(raw.slice(0, 2), 16),
      parseInt(raw.slice(2, 4), 16),
      parseInt(raw.slice(4, 6), 16),
    ];
  }
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(text);
  if (rgb) {
    const parts = rgb[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    if (parts.length >= 3 && parts.every((part) => Number.isFinite(part))) {
      return [parts[0], parts[1], parts[2]];
    }
  }
  return fallback;
}

function rgba(color: RGB, alpha: number): string {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

function clonePalette(palette: Palette): Palette {
  return {
    ink: [...palette.ink] as RGB,
    ember: [...palette.ember] as RGB,
    gold: [...palette.gold] as RGB,
    rose: [...palette.rose] as RGB,
  };
}

function blendColor(current: RGB, target: RGB, amount: number) {
  current[0] += (target[0] - current[0]) * amount;
  current[1] += (target[1] - current[1]) * amount;
  current[2] += (target[2] - current[2]) * amount;
}

function blendPalette(current: Palette, target: Palette, amount: number) {
  blendColor(current.ink, target.ink, amount);
  blendColor(current.ember, target.ember, amount);
  blendColor(current.gold, target.gold, amount);
  blendColor(current.rose, target.rose, amount);
}

function readPalette(): Palette {
  const styles = getComputedStyle(document.documentElement);
  return {
    ink: parseColor(styles.getPropertyValue("--color-ink"), [247, 245, 240]),
    ember: parseColor(styles.getPropertyValue("--color-ember"), [247, 245, 240]),
    gold: parseColor(styles.getPropertyValue("--color-gold"), [218, 210, 193]),
    rose: parseColor(styles.getPropertyValue("--color-rose"), [201, 192, 173]),
  };
}

function makeSprite(color: RGB): HTMLCanvasElement {
  const sprite = document.createElement("canvas");
  sprite.width = 64;
  sprite.height = 64;
  const context = sprite.getContext("2d");
  if (!context) return sprite;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, rgba([255, 252, 246], 1));
  gradient.addColorStop(0.14, rgba(color, 0.95));
  gradient.addColorStop(0.4, rgba(color, 0.36));
  gradient.addColorStop(0.72, rgba(color, 0.08));
  gradient.addColorStop(1, rgba(color, 0));
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return sprite;
}

function buildSprites(palette: Palette): HTMLCanvasElement[] {
  return [makeSprite(palette.ember), makeSprite(palette.gold), makeSprite(palette.rose)];
}

export default function InteractiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const surface: HTMLCanvasElement = canvas;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;
    const ctx: CanvasRenderingContext2D = context;

    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = reduceQuery.matches;
    let disposed = false;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let spacing = 34;
    let dots: Dot[] = [];
    let particles: Particle[] = [];
    const sparks: Spark[] = [];
    const rings: Ring[] = [];

    let targetPalette = readPalette();
    let currentPalette = clonePalette(targetPalette);
    let sprites = buildSprites(targetPalette);

    const pointer = {
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      strength: 0,
      burst: 0,
      real: false,
    };

    let stopFrames: (() => void) | null = null;
    let running = false;

    function isDark() {
      return document.documentElement.classList.contains("dark");
    }

    function buildDots() {
      spacing = width < 640 ? 30 : 34;
      const columns = Math.floor(width / spacing) + 1;
      const rows = Math.floor(height / spacing) + 1;
      const offsetX = (width - (columns - 1) * spacing) / 2;
      const offsetY = (height - (rows - 1) * spacing) / 2;
      dots = new Array(columns * rows);
      let index = 0;
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const x = offsetX + column * spacing;
          const y = offsetY + row * spacing;
          dots[index++] = { x, y, drawX: x, drawY: y, phase: x * 0.011 + y * 0.013 };
        }
      }
    }

    function buildParticles() {
      const count = Math.min(64, Math.max(20, Math.round((width * height) / 23000)));
      particles = new Array(count);
      for (let index = 0; index < count; index++) {
        const roll = Math.random();
        const x = Math.random() * width;
        const y = Math.random() * height;
        particles[index] = {
          x,
          y,
          px: x,
          py: y,
          vx: (Math.random() - 0.5) * 0.22,
          vy: -(0.05 + Math.random() * 0.28),
          size: 0.65 + Math.random() * 1.35,
          alpha: 0.3 + Math.random() * 0.5,
          phase: Math.random() * TAU,
          twinkle: 0.0009 + Math.random() * 0.0016,
          color: roll < 0.55 ? 0 : roll < 0.85 ? 1 : 2,
        };
      }
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      if (!width || !height) return;
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      surface.width = Math.round(width * dpr);
      surface.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildDots();
      buildParticles();
      pointer.x = width * 0.5;
      pointer.y = height * 0.42;
      pointer.tx = pointer.x;
      pointer.ty = pointer.y;
      pointer.strength = 0;
      pointer.burst = 0;
      if (reduced) {
        drawStill();
      } else {
        drawScene(performance.now(), TARGET_FRAME_MS);
      }
    }

    function spawnBurst(x: number, y: number) {
      rings.push({ x, y, age: 0, life: 900 });
      const sparkCount = width < 640 ? 12 : 18;
      for (let index = 0; index < sparkCount; index++) {
        const angle = Math.random() * TAU;
        const speed = 1.1 + Math.random() * 4.4;
        const roll = Math.random();
        sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.5,
          age: 0,
          life: 480 + Math.random() * 680,
          size: 0.7 + Math.random() * 1.1,
          alpha: 0.65 + Math.random() * 0.35,
          color: roll < 0.56 ? 0 : roll < 0.86 ? 1 : 2,
        });
      }
      pointer.tx = x;
      pointer.ty = y;
      pointer.x = x;
      pointer.y = y;
      pointer.strength = Math.max(pointer.strength, 0.85);
      pointer.burst = 1;
      pointer.real = true;
    }

    function drawPointerGlow(dark: boolean) {
      const strength = pointer.strength + pointer.burst * 0.6;
      if (strength <= 0.01) return;
      const radius = 280;
      const base = (dark ? 0.16 : 0.11) * Math.min(1.4, strength);
      const gradient = ctx.createRadialGradient(
        pointer.x,
        pointer.y,
        0,
        pointer.x,
        pointer.y,
        radius
      );
      gradient.addColorStop(0, rgba(currentPalette.ember, base));
      gradient.addColorStop(0.38, rgba(currentPalette.gold, base * 0.42));
      gradient.addColorStop(1, rgba(currentPalette.ember, 0));
      ctx.fillStyle = gradient;
      ctx.fillRect(pointer.x - radius, pointer.y - radius, radius * 2, radius * 2);
    }

    function drawDots(now: number, animated: boolean, dark: boolean) {
      const baseAlpha = dark ? 0.17 : 0.16;
      const baseRadius = 1.05;
      ctx.fillStyle = rgba(currentPalette.ink, baseAlpha);
      ctx.beginPath();

      // Pass 1: quiet grid dots (batched into a single path). Store the wobbled
      // positions so the pointer lens pass below never re-evaluates sin/cos.
      for (const dot of dots) {
        const wobbleX = animated ? Math.cos(now * 0.00034 + dot.phase * 1.3) * 0.9 : 0;
        const wobbleY = animated ? Math.sin(now * 0.00042 + dot.phase) * 1.1 : 0;
        const x = dot.x + wobbleX;
        const y = dot.y + wobbleY;
        dot.drawX = x;
        dot.drawY = y;
        const dx = x - pointer.x;
        const dy = y - pointer.y;
        if (animated && pointer.strength > 0.01 && dx * dx + dy * dy < POINTER_RADIUS_SQ) continue;
        ctx.moveTo(x + baseRadius, y);
        ctx.arc(x, y, baseRadius, 0, TAU);
      }
      ctx.fill();

      if (!animated || pointer.strength <= 0.01) return;

      // Pass 2: dots near the pointer — displaced into a soft lens and lit with ember.
      for (const dot of dots) {
        const baseX = dot.drawX;
        const baseY = dot.drawY;
        const dx = baseX - pointer.x;
        const dy = baseY - pointer.y;
        const distSq = dx * dx + dy * dy;
        if (distSq >= POINTER_RADIUS_SQ) continue;
        const dist = Math.sqrt(distSq) || 1;
        const falloff = 1 - dist / POINTER_RADIUS;
        const force = falloff * falloff * (3 - 2 * falloff) * pointer.strength;
        if (force < 0.015) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        const x = baseX + nx * force * 22 - ny * force * 10;
        const y = baseY + ny * force * 22 + nx * force * 10;
        ctx.fillStyle = rgba(currentPalette.ember, Math.min(1, baseAlpha + force * 0.85));
        ctx.beginPath();
        ctx.arc(x, y, baseRadius + force * 1.35, 0, TAU);
        ctx.fill();
      }
    }

    function drawParticles(now: number, dt: number, animated: boolean, dark: boolean) {
      const step = dt / REFERENCE_STEP_MS;
      const near: { index: number; dist: number }[] = [];

      for (let index = 0; index < particles.length; index++) {
        const particle = particles[index];
        if (animated) {
          particle.phase += particle.twinkle * dt;
          particle.x += particle.vx * step;
          particle.y += particle.vy * step;
          if (particle.y < -24) {
            particle.y = height + 24;
            particle.x = Math.random() * width;
          } else if (particle.y > height + 24) {
            particle.y = -24;
          }
          if (particle.x < -24) {
            particle.x = width + 24;
          } else if (particle.x > width + 24) {
            particle.x = -24;
          }
        }

        let px = particle.x;
        let py = particle.y;
        if (animated && pointer.strength > 0.01) {
          const dx = px - pointer.x;
          const dy = py - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 230 * 230) {
            const dist = Math.sqrt(distSq) || 1;
            const falloff = 1 - dist / 230;
            const force = falloff * falloff * pointer.strength;
            const nx = dx / dist;
            const ny = dy / dist;
            px += nx * force * 30 - ny * force * 13;
            py += ny * force * 30 + nx * force * 13;
            if (dist < 190 && force > 0.08 && near.length < 14) {
              near.push({ index, dist });
            }
          }
        }
        particle.px = px;
        particle.py = py;
      }

      // Constellation threads — connect the pointer to its nearest embers.
      if (animated && near.length > 0) {
        near.sort((a, b) => a.dist - b.dist);
        const linkCount = Math.min(near.length, 6);
        ctx.lineWidth = 1;
        for (let index = 0; index < linkCount; index++) {
          const item = near[index];
          const particle = particles[item.index];
          const strength = 1 - item.dist / 190;
          ctx.strokeStyle = rgba(
            index % 3 === 1 ? currentPalette.gold : currentPalette.ember,
            strength * strength * 0.38
          );
          ctx.beginPath();
          ctx.moveTo(pointer.x, pointer.y);
          ctx.lineTo(particle.px, particle.py);
          ctx.stroke();
        }
      }

      // Particles — soft glow sprites.
      for (const particle of particles) {
        const twinkle = animated ? 0.62 + 0.38 * Math.sin(particle.phase) : 0.82;
        ctx.globalAlpha = particle.alpha * twinkle * (dark ? 1 : 0.72);
        const size = particle.size * 11;
        ctx.drawImage(sprites[particle.color], particle.px - size / 2, particle.py - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
    }

    function drawBursts(dt: number, dark: boolean) {
      const step = dt / REFERENCE_STEP_MS;
      const glow = dark ? 1 : 0.8;

      for (let index = sparks.length - 1; index >= 0; index--) {
        const spark = sparks[index];
        spark.age += dt;
        if (spark.age >= spark.life) {
          sparks.splice(index, 1);
          continue;
        }
        const drag = Math.pow(0.955, step);
        spark.vx *= drag;
        spark.vy = spark.vy * drag + 0.018 * step;
        spark.x += spark.vx * step;
        spark.y += spark.vy * step;
        const life = spark.age / spark.life;
        const size = spark.size * 10 * (1 - life * 0.45);
        ctx.globalAlpha = (1 - life) * spark.alpha * glow;
        ctx.drawImage(sprites[spark.color], spark.x - size / 2, spark.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;

      for (let index = rings.length - 1; index >= 0; index--) {
        const ring = rings[index];
        ring.age += dt;
        if (ring.age >= ring.life) {
          rings.splice(index, 1);
          continue;
        }
        const progress = ring.age / ring.life;
        const ease = 1 - Math.pow(1 - progress, 3);
        const radius = 12 + ease * 190;
        ctx.globalAlpha = (1 - progress) * 0.42 * glow;
        ctx.lineWidth = Math.max(0.4, 1.6 * (1 - progress));
        ctx.strokeStyle = rgba(currentPalette.ember, 1);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, radius, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function drawStill() {
      if (!width || !height) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const dark = isDark();
      ctx.globalCompositeOperation = "source-over";
      pointer.strength = 0;
      drawDots(0, false, dark);
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      for (const particle of particles) {
        particle.px = particle.x;
        particle.py = particle.y;
      }
      drawParticles(0, 0, false, dark);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }

    function drawScene(now: number, dt: number) {
      if (!width || !height) return;
      const dark = isDark();
      const blend = 1 - Math.exp(-dt / 150);

      blendPalette(currentPalette, targetPalette, blend);

      // Pointer easing: stays anchored to the cursor while it is over the page,
      // and only drifts ambiently before the first pointer interaction or after
      // the pointer leaves. A still cursor never sends the spotlight wandering.
      const idle = !pointer.real;
      let targetX: number;
      let targetY: number;
      let targetStrength: number;
      if (idle) {
        targetX =
          width * 0.5 +
          Math.sin(now * 0.0001) * width * 0.34 +
          Math.cos(now * 0.000061 + 1.4) * width * 0.07;
        targetY = height * 0.42 + Math.cos(now * 0.00012 + 0.5) * height * 0.26;
        targetStrength = 0.55;
      } else {
        targetX = pointer.tx;
        targetY = pointer.ty;
        targetStrength = 1;
      }
      const follow = 1 - Math.exp(-dt * 0.03);
      pointer.x += (targetX - pointer.x) * follow;
      pointer.y += (targetY - pointer.y) * follow;
      pointer.strength += (targetStrength - pointer.strength) * (1 - Math.exp(-dt * 0.0025));
      pointer.burst *= Math.exp(-dt * 0.0032);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;

      drawPointerGlow(dark);
      drawDots(now, true, dark);

      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      drawParticles(now, dt, true, dark);
      drawBursts(dt, dark);

      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }

    function start() {
      if (running || reduced || disposed) return;
      running = true;
      stopFrames = onAnimationFrame((now, dt) => {
        if (!running || disposed) return;
        drawScene(now, dt);
      });
    }

    function stop() {
      running = false;
      if (stopFrames) stopFrames();
      stopFrames = null;
    }

    function onPointerMove(event: PointerEvent) {
      if (reduced) return;
      pointer.tx = event.clientX;
      pointer.ty = event.clientY;
      pointer.real = true;
    }

    function onPointerDown(event: PointerEvent) {
      if (reduced) return;
      // Mouse clicks stay quiet — only touch taps spawn the ember burst.
      if (event.pointerType !== "touch") return;
      spawnBurst(event.clientX, event.clientY);
    }

    function onPointerLeave() {
      pointer.real = false;
    }

    function onVisibility() {
      if (document.hidden) stop();
      else start();
    }

    function onReduceChange() {
      reduced = reduceQuery.matches;
      if (reduced) {
        stop();
        currentPalette = clonePalette(targetPalette);
        drawStill();
      } else {
        start();
      }
    }

    function onResize() {
      resize();
      if (!reduced) start();
    }

    const observer = new MutationObserver(() => {
      targetPalette = readPalette();
      sprites = buildSprites(targetPalette);
      if (reduced) {
        currentPalette = clonePalette(targetPalette);
        drawStill();
      }
    });

    resize();
    if (!reduced) start();
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("mouseleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);
    reduceQuery.addEventListener("change", onReduceChange);

    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.documentElement.removeEventListener("mouseleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      reduceQuery.removeEventListener("change", onReduceChange);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="aurora left-[-14%] top-[-22%] size-[620px] bg-[radial-gradient(closest-side,rgba(247,245,240,0.07),transparent)]" />
      <div className="aurora aurora-slow right-[-14%] top-[0%] size-[680px] bg-[radial-gradient(closest-side,rgba(218,210,193,0.06),transparent)]" />
      <div className="aurora left-[18%] bottom-[-30%] size-[640px] bg-[radial-gradient(closest-side,rgba(201,192,173,0.05),transparent)]" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
