"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Check, ArrowRight } from "lucide-react";

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  href?: string;
  completed?: boolean;
}

const DEFAULT_STEPS: OnboardingStep[] = [
  {
    id: "verify",
    title: "Verify Google identity",
    description: "Sign in with minimum-scope OAuth to unlock verified contacts.",
    completed: true,
  },
  {
    id: "profile",
    title: "Complete role, skills & bio",
    description: "Help teammates understand your stack and collaboration style.",
    href: "/profile",
  },
  {
    id: "discoverable",
    title: "Publish availability on /people",
    description: "Let hackathon leads and researchers invite you directly on Gmail.",
    href: "/people",
  },
  {
    id: "explore",
    title: "Explore active requisitions",
    description: "Filter SIH, ETHGlobal, NeurIPS, and solo builder posts.",
    href: "/feed",
  },
  {
    id: "post",
    title: "Post your first requirement",
    description: "Recruit a complementary teammate for your next build or paper.",
    href: "/post",
  },
];

interface OnboardingChecklistProps {
  steps?: OnboardingStep[];
  storageKey?: string;
  title?: string;
  className?: string;
}

export function OnboardingChecklist({
  steps = DEFAULT_STEPS,
  storageKey = "xyro_onboarding_checked",
  title = "Onboarding Checklist",
  className = "",
}: OnboardingChecklistProps) {
  const [checkedIds, setCheckedIds] = useState<string[]>(() =>
    steps.filter((s) => s.completed).map((s) => s.id)
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCheckedIds((prev) => Array.from(new Set([...prev, ...parsed])));
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const toggleStep = (id: string) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const completedCount = steps.filter(
    (s) => s.completed || checkedIds.includes(s.id)
  ).length;
  const percent = Math.round((completedCount / steps.length) * 100);

  return (
    <div
      className={`border border-[var(--border-default)] bg-[var(--bg-surface)] rounded-2xl p-5 sm:p-6 ${className}`}
    >
      <div className="flex items-center justify-between gap-4 mb-3">
        <div>
          <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[#c49a72]">
            GETTING STARTED
          </span>
          <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] mt-0.5">
            {title}
          </h3>
        </div>
        <span className="font-editorial-mono text-xs tabular-nums text-[var(--text-secondary)]">
          {completedCount}/{steps.length} · {percent}%
        </span>
      </div>

      {/* Animated Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden mb-5">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-[#5c4029] via-[#a67647] to-[#c49a72]"
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>

      <ul className="space-y-2.5 list-none p-0 m-0">
        {steps.map((step) => {
          const isDone = Boolean(step.completed) || checkedIds.includes(step.id);
          return (
            <li
              key={step.id}
              className={`flex items-start justify-between gap-3 p-3 rounded-xl border transition-colors ${
                isDone
                  ? "border-[var(--border-highlight)] bg-[var(--accent-muted)]"
                  : "border-[var(--border-default)] bg-[var(--bg-canvas)] hover:border-[var(--border-highlight)]"
              }`}
            >
              <button
                type="button"
                onClick={() => toggleStep(step.id)}
                className="flex items-start gap-3 text-left flex-1 cursor-pointer"
              >
                <span
                  className={`mt-0.5 w-5 h-5 shrink-0 rounded-full border flex items-center justify-center transition-colors ${
                    isDone
                      ? "bg-[#8c6239] border-[#8c6239] text-white"
                      : "border-[var(--border-highlight)] bg-transparent"
                  }`}
                >
                  {isDone && <Check className="w-3 h-3" />}
                </span>
                <div>
                  <span
                    className={`block text-xs sm:text-sm font-medium ${
                      isDone
                        ? "line-through text-[var(--text-secondary)]"
                        : "text-[var(--text-primary)]"
                    }`}
                  >
                    {step.title}
                  </span>
                  <span className="block text-[11px] text-[var(--text-tertiary)] mt-0.5">
                    {step.description}
                  </span>
                </div>
              </button>

              {step.href && !isDone && (
                <Link
                  href={step.href}
                  className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-[#c49a72] hover:underline mt-0.5"
                >
                  Go <ArrowRight className="w-3 h-3" />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
