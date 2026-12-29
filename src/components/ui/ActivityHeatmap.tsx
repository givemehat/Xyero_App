"use client";

import React, { useMemo } from "react";
import { motion } from "motion/react";

/**
 * Editorial activity heatmap inspired by @uiarc/activity-heatmap.
 * Pure deterministic visual representing collaborator discovery cadence.
 */
export function ActivityHeatmap({ className = "" }: { className?: string }) {
  const weeks = 16;
  const days = 5;

  const grid = useMemo(() => {
    const levels: number[][] = [];
    for (let w = 0; w < weeks; w++) {
      const col: number[] = [];
      for (let d = 0; d < days; d++) {
        // Deterministic pseudo-random pattern with rising momentum toward recent weeks
        const seed = (w * 7 + d * 13 + (w * d) % 5) % 10;
        const boost = w > 9 ? 1 : 0;
        const raw = seed + boost;
        const level = raw >= 8 ? 3 : raw >= 5 ? 2 : raw >= 3 ? 1 : 0;
        col.push(level);
      }
      levels.push(col);
    }
    return levels;
  }, []);

  const colorForLevel = (level: number) => {
    if (level === 3) return "bg-[#c49a72]";
    if (level === 2) return "bg-[#8c6239]";
    if (level === 1) return "bg-[#5c4029]/70";
    return "bg-[var(--bg-elevated)]";
  };

  return (
    <div
      className={`border border-[var(--border-default)] bg-[var(--bg-canvas)] p-6 flex flex-col justify-between gap-4 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)]">
            ACTIVITY PULSE
          </span>
          <h3 className="font-editorial text-2xl font-medium mt-1">
            Steady builder momentum.
          </h3>
        </div>
        <span className="font-editorial-mono text-[10px] text-[#c49a72] uppercase tracking-[0.1em]">
          Last 16 wks
        </span>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto py-1" aria-label="Collaboration activity heatmap">
        {grid.map((col, wIdx) => (
          <div key={wIdx} className="flex flex-col gap-1.5 shrink-0">
            {col.map((lvl, dIdx) => (
              <motion.span
                key={`${wIdx}-${dIdx}`}
                initial={{ opacity: 0, scale: 0.6 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: 0.28,
                  delay: (wIdx * 0.018) + (dIdx * 0.01),
                }}
                whileHover={{ scale: 1.3 }}
                className={`w-3.5 h-3.5 rounded-[3px] transition-colors ${colorForLevel(lvl)}`}
              />
            ))}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between text-[11px] text-[var(--text-tertiary)] font-editorial-mono">
        <span>Verified matches &amp; listings</span>
        <div className="inline-flex items-center gap-1">
          <span>Less</span>
          {[0, 1, 2, 3].map((l) => (
            <span key={l} className={`w-2.5 h-2.5 rounded-[2px] ${colorForLevel(l)}`} />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
