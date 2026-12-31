"use client";

import React, { useEffect, useRef } from "react";
import { useTheme } from "@/context/ThemeContext";

interface NodePoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

/**
 * Interactive Vanta.js NET-inspired canvas background tailored for Xyero's
 * grey, white, black, and warm brown editorial palette.
 * Adapts automatically to light/dark themes and respects prefers-reduced-motion.
 */
export function VantaHeroBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let animationFrameId = 0;
    let width = 0;
    let height = 0;
    let nodes: NodePoint[] = [];

    const pointer = { x: -9999, y: -9999, active: false };
    const isDark = resolvedTheme === "dark";

    const palette = isDark
      ? {
          line: "196, 154, 114", // warm bronze brown
          node: "244, 240, 234", // warm ivory white
          glow: "140, 98, 57", // saddle brown ambient
          secondaryLine: "168, 159, 150", // stone grey
        }
      : {
          line: "92, 64, 41", // deep espresso brown
          node: "22, 19, 17", // espresso black
          glow: "140, 98, 57", // warm bronze ambient
          secondaryLine: "120, 111, 102", // taupe grey
        };

    const initNodes = () => {
      const area = width * height;
      const count = Math.min(Math.max(Math.floor(area / 18000), 28), 72);
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.34,
        vy: (Math.random() - 0.5) * 0.34,
        radius: Math.random() * 1.6 + 1.0,
        alpha: Math.random() * 0.45 + 0.25,
      }));
    };

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (!rect) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(rect.width, 1);
      height = Math.max(rect.height, 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initNodes();
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      // Subtle Vanta-style ambient warm radial glow
      const glowX = pointer.active ? pointer.x : width * 0.5;
      const glowY = pointer.active ? pointer.y : height * 0.36;
      const grad = ctx.createRadialGradient(
        glowX,
        glowY,
        0,
        glowX,
        glowY,
        Math.max(width, height) * 0.55
      );
      grad.addColorStop(0, `rgba(${palette.glow}, ${isDark ? 0.14 : 0.08})`);
      grad.addColorStop(0.55, `rgba(${palette.secondaryLine}, ${isDark ? 0.04 : 0.025})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const maxDist = Math.min(Math.max(width * 0.13, 120), 175);

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];

        if (!prefersReducedMotion) {
          a.x += a.vx;
          a.y += a.vy;

          if (a.x < -10) a.x = width + 10;
          if (a.x > width + 10) a.x = -10;
          if (a.y < -10) a.y = height + 10;
          if (a.y > height + 10) a.y = -10;

          // Gentle pointer repulsion/parallax
          if (pointer.active) {
            const pdx = pointer.x - a.x;
            const pdy = pointer.y - a.y;
            const pdist = Math.hypot(pdx, pdy);
            if (pdist > 0 && pdist < 180) {
              const force = (1 - pdist / 180) * 0.015;
              a.x += pdx * force;
              a.y += pdy * force;
            }
          }
        }

        // Draw connecting mesh edges
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const opacity = (1 - dist / maxDist) * (isDark ? 0.24 : 0.16);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle =
              (i + j) % 3 === 0
                ? `rgba(${palette.line}, ${opacity})`
                : `rgba(${palette.secondaryLine}, ${opacity * 0.72})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }

        // Connect node to pointer when close
        if (pointer.active) {
          const pdx = a.x - pointer.x;
          const pdy = a.y - pointer.y;
          const pdist = Math.hypot(pdx, pdy);
          if (pdist < 165) {
            const opacity = (1 - pdist / 165) * (isDark ? 0.36 : 0.24);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.strokeStyle = `rgba(${palette.line}, ${opacity})`;
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }

        // Draw node dot
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${palette.node}, ${a.alpha * (isDark ? 0.7 : 0.5)})`;
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        animationFrameId = window.requestAnimationFrame(drawFrame);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    resize();
    drawFrame();

    const parent = canvas.parentElement;
    window.addEventListener("resize", resize);
    parent?.addEventListener("pointermove", handlePointerMove);
    parent?.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", resize);
      parent?.removeEventListener("pointermove", handlePointerMove);
      parent?.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [resolvedTheme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-90"
    />
  );
}
