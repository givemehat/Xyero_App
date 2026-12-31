"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { Star } from "lucide-react";

interface ProfileRatingProps {
  value?: number;
  max?: number;
  count?: number;
  readOnly?: boolean;
  label?: string;
  onChange?: (rating: number) => void;
  className?: string;
}

/**
 * Interactive profile rating widget inspired by @uiarc/rating.
 * Styled to match Xyero's grey, white, black, and warm bronze palette.
 */
export function ProfileRating({
  value = 0,
  max = 5,
  count,
  readOnly = false,
  label = "Collaborator rating",
  onChange,
  className = "",
}: ProfileRatingProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [localValue, setLocalValue] = useState<number>(value);

  const current = onChange ? value : localValue;
  const activeRating = hovered ?? current;

  const handleSelect = (score: number) => {
    if (readOnly) return;
    if (onChange) {
      onChange(score);
    } else {
      setLocalValue(score);
    }
  };

  return (
    <div
      className={`inline-flex flex-col gap-1.5 ${className}`}
      role={readOnly ? "img" : "radiogroup"}
      aria-label={`${label}: ${current} out of ${max}`}
    >
      <div
        className="inline-flex items-center gap-1"
        onMouseLeave={() => setHovered(null)}
      >
        {Array.from({ length: max }, (_, i) => {
          const score = i + 1;
          const filled = score <= Math.round(activeRating);

          return (
            <motion.button
              key={score}
              type="button"
              disabled={readOnly}
              role={readOnly ? undefined : "radio"}
              aria-checked={readOnly ? undefined : score === current}
              aria-label={`${score} star${score > 1 ? "s" : ""}`}
              whileHover={readOnly ? undefined : { scale: 1.2 }}
              whileTap={readOnly ? undefined : { scale: 0.9 }}
              transition={{ type: "spring", stiffness: 420, damping: 22 }}
              onMouseEnter={() => !readOnly && setHovered(score)}
              onClick={() => handleSelect(score)}
              className={`p-0.5 transition-colors ${
                readOnly ? "cursor-default" : "cursor-pointer"
              }`}
            >
              <Star
                className={`w-4 h-4 transition-colors duration-150 ${
                  filled
                    ? "fill-[#c49a72] text-[#c49a72]"
                    : "fill-transparent text-[var(--text-tertiary)]"
                }`}
              />
            </motion.button>
          );
        })}

        <span className="ml-2 font-editorial-mono text-[11px] tabular-nums text-[var(--text-primary)]">
          {current > 0 ? current.toFixed(1) : "New"}
        </span>
        {typeof count === "number" && (
          <span className="text-[11px] text-[var(--text-tertiary)]">
            ({count})
          </span>
        )}
      </div>
      {!readOnly && hovered !== null && (
        <span className="font-editorial-mono text-[10px] tracking-[0.06em] uppercase text-[#c49a72]">
          {hovered === 5
            ? "Exceptional Teammate"
            : hovered === 4
              ? "Great Collaborator"
              : hovered === 3
                ? "Solid Contributor"
                : hovered === 2
                  ? "Fair"
                  : "Needs Improvement"}
        </span>
      )}
    </div>
  );
}
