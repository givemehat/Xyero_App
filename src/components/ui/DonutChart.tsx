"use client";

import React from "react";
import { motion } from "motion/react";

interface Segment {
  label: string;
  value: number;
  color: string;
}

const DEFAULT_SEGMENTS: Segment[] = [
  { label: "Hackathons", value: 46, color: "#c49a72" },
  { label: "Research Papers", value: 32, color: "#8c6239" },
  { label: "Solo Builders", value: 22, color: "#6b6259" },
];

/**
 * Clean animated SVG donut chart inspired by @uiarc/donut-chart.
 */
export function DonutChart({
  segments = DEFAULT_SEGMENTS,
  className = "",
}: {
  segments?: Segment[];
  className?: string;
}) {
  const radius = 52;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((acc, s) => acc + s.value, 0);

  let cumulative = 0;

  return (
    <div
      className={`border border-[var(--border-default)] bg-[var(--bg-canvas)] p-6 flex flex-col justify-between gap-4 ${className}`}
    >
      <div>
        <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)]">
          DISCOVERY MIX
        </span>
        <h3 className="font-editorial text-2xl font-medium mt-1">
          Where teams form most.
        </h3>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="var(--bg-elevated)"
              strokeWidth={strokeWidth}
            />
            {segments.map((seg, idx) => {
              const fraction = seg.value / total;
              const dash = fraction * circumference;
              const offset = -cumulative * circumference;
              cumulative += fraction;

              return (
                <motion.circle
                  key={seg.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.55, delay: idx * 0.12 }}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-editorial text-3xl font-semibold leading-none">
              24+
            </span>
            <span className="font-editorial-mono text-[9px] uppercase tracking-[0.12em] text-[var(--text-tertiary)] mt-0.5">
              Active
            </span>
          </div>
        </div>

        <ul className="space-y-2.5 flex-1 w-full list-none p-0 m-0">
          {segments.map((seg) => (
            <li
              key={seg.label}
              className="flex items-center justify-between text-xs border-b border-[var(--border-subtle)] pb-2 last:border-b-0 last:pb-0"
            >
              <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                {seg.label}
              </span>
              <span className="font-editorial-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                {seg.value}%
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
