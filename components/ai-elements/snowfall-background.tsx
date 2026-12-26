"use client";

import * as React from "react";

const DESKTOP_FLAKE_COUNT = 72;
const MOBILE_FLAKE_COUNT = 34;

function isDark() {
  return typeof document !== "undefined"
    ? document.documentElement.classList.contains("dark")
    : false;
}

function flakeOpacityRange(dark: boolean) {
  return dark ? [0.25, 0.65] : [0.35, 0.7];
}

interface Snowflake {
  x: number;
  y: number;
  size: number;
  opacity: number;
  speed: number;
  sway: number;
  swaySpeed: number;
  phase: number;
  tone: 0 | 1;
}

function createFlake(width: number, height: number): Snowflake {
  return {
    x: Math.random() * width,
    y: Math.random() * height - height,
    size: 0.8 + Math.random() * 1.7,
    opacity: Math.random(),
    speed: 0.4 + Math.random() * 1.2,
    sway: 0.5 + Math.random() * 1.5,
    swaySpeed: 0.001 + Math.random() * 0.003,
    phase: Math.random() * Math.PI * 2,
    tone: Math.random() > 0.5 ? 0 : 1,
  };
}

function resetFlake(flake: Snowflake, width: number) {
  flake.y = -flake.size;
  flake.x = Math.random() * width;
}

function actualOpacity(flake: Snowflake, dark: boolean) {
  const [lo, hi] = flakeOpacityRange(dark);
  return lo + flake.opacity * (hi - lo);
}

function flakeFill(f: Snowflake, dark: boolean) {
  if (dark) {
    return `rgba(244, 244, 242, ${actualOpacity(f, dark)})`;
  }
  const r = f.tone === 0 ? 148 : 100;
  const g = f.tone === 0 ? 163 : 116;
  const b = f.tone === 0 ? 184 : 139;
  return `rgba(${r}, ${g}, ${b}, ${actualOpacity(f, dark)})`;
}

export function SnowfallBackground({
  enabled = true,
}: {
  enabled?: boolean;
}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const rafRef = React.useRef<number | null>(null);
  const flakesRef = React.useRef<Snowflake[]>([]);
  const dprRef = React.useRef(1);
  const widthRef = React.useRef(0);
  const heightRef = React.useRef(0);
  const timeRef = React.useRef(0);
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    setReady(true);
  }, []);

  const resize = React.useCallback(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    dprRef.current = dpr;
    widthRef.current = rect.width;
    heightRef.current = rect.height;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
  }, []);

  function draw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = widthRef.current;
    const height = heightRef.current;
    const dpr = dprRef.current;
    const flakes = flakesRef.current;
    const dark = isDark();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpr, dpr);

    timeRef.current += 1;

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.y += f.speed;
      f.x += Math.sin(timeRef.current * f.swaySpeed + f.phase) * f.sway;

      if (f.y > height) {
        resetFlake(f, width);
      }

      ctx.globalAlpha = 1;
      ctx.fillStyle = flakeFill(f, dark);
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
      ctx.fill();
    }

    rafRef.current = requestAnimationFrame(draw);
  }

  const start = React.useCallback(() => {
    if (!enabled || !ready) return;
    cancelAnimationFrame(rafRef.current ?? 0);
    const canvas = canvasRef.current;
    if (!canvas) return;
    resize();
    const container = containerRef.current;
    if (!container) return;
    flakesRef.current = Array.from(
      { length: container.clientWidth > 768 ? DESKTOP_FLAKE_COUNT : MOBILE_FLAKE_COUNT },
      () => createFlake(container.clientHeight, container.clientWidth),
    );
    timeRef.current = 0;
    rafRef.current = requestAnimationFrame(draw);
  }, [enabled, ready, resize]);

  const stop = React.useCallback(() => {
    cancelAnimationFrame(rafRef.current ?? 0);
    rafRef.current = null;
  }, []);

  const handleVisibilityChange = React.useCallback(() => {
    if (document.hidden) stop();
    else start();
  }, [start, stop]);

  React.useEffect(() => {
    if (!enabled) {
      stop();
      return undefined;
    }
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    canvas.style.display = "";
    resize();
    const container = containerRef.current;
    let observer: ResizeObserver | null = null;
    if (container) {
      observer = new ResizeObserver(resize);
      observer.observe(container);
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (!document.hidden) start();

    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (container && observer) observer.disconnect();
    };
  }, [enabled, ready, resize, start, stop, handleVisibilityChange]);

  if (!ready || !enabled) return null;

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full pointer-events-none select-none z-0"
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className="inset-0 w-full h-full block"
        style={{ display: "block" }}
      />
    </div>
  );
}
