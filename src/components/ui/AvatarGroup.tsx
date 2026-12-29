"use client";

import React from "react";
import { motion } from "motion/react";

interface AvatarItem {
  initials: string;
  label: string;
  accent?: boolean;
}

interface AvatarGroupProps {
  items?: AvatarItem[];
  extraCount?: string;
  caption?: string;
  className?: string;
}

const DEFAULT_ITEMS: AvatarItem[] = [
  { initials: "RS", label: "Rajnish Singh — Founder", accent: true },
  { initials: "AS", label: "Ashish — Co-Founder (Tech)" },
  { initials: "YG", label: "Yugansh — Co-Founder (Business)" },
];

/**
 * Animated overlapping avatar group inspired by @beui/avatar-group.
 */
export function AvatarGroup({
  items = DEFAULT_ITEMS,
  extraCount = "+24",
  caption = "Verified founders & active builders",
  className = "",
}: AvatarGroupProps) {
  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <div className="flex items-center -space-x-2.5 group">
        {items.map((item) => (
          <motion.div
            key={item.initials}
            title={item.label}
            whileHover={{ y: -4, scale: 1.08, zIndex: 20 }}
            transition={{ type: "spring", stiffness: 400, damping: 22 }}
            className={`relative w-8 h-8 rounded-full border-2 border-[var(--bg-canvas)] flex items-center justify-center font-editorial text-xs font-semibold tracking-wider select-none cursor-default ${
              item.accent
                ? "bg-[#8c6239] text-[#f4f0ea]"
                : "bg-[var(--bg-elevated)] text-[var(--text-primary)]"
            }`}
          >
            {item.initials}
          </motion.div>
        ))}
        {extraCount && (
          <div className="relative w-8 h-8 rounded-full border-2 border-[var(--bg-canvas)] bg-[var(--bg-surface)] flex items-center justify-center font-editorial-mono text-[9px] text-[#c49a72]">
            {extraCount}
          </div>
        )}
      </div>
      {caption && (
        <span className="text-xs text-[var(--text-secondary)]">{caption}</span>
      )}
    </div>
  );
}
