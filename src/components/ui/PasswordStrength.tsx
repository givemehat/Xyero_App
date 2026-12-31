"use client";

import React, { useMemo } from "react";
import { motion } from "motion/react";
import { Check, X } from "lucide-react";

interface PasswordStrengthProps {
  password: string;
  className?: string;
}

/**
 * Reusable password strength meter inspired by @uiarc/password-strength.
 * NOTE: Xyero/RIVQ currently uses Google OAuth only (passwordless).
 * This component is ready for any future email/password flow.
 */
export function PasswordStrength({ password, className = "" }: PasswordStrengthProps) {
  const checks = useMemo(
    () => [
      { label: "At least 8 characters", passed: password.length >= 8 },
      { label: "Contains an uppercase letter", passed: /[A-Z]/.test(password) },
      { label: "Contains a number", passed: /\d/.test(password) },
      { label: "Contains a symbol", passed: /[^A-Za-z0-9]/.test(password) },
    ],
    [password]
  );

  const score = checks.filter((c) => c.passed).length;

  const meta =
    score === 0
      ? { label: "Enter password", color: "bg-[var(--bg-elevated)]", text: "text-[var(--text-tertiary)]" }
      : score === 1
        ? { label: "Weak", color: "bg-rose-500", text: "text-rose-400" }
        : score === 2
          ? { label: "Fair", color: "bg-amber-500", text: "text-amber-400" }
          : score === 3
            ? { label: "Good", color: "bg-[#a67647]", text: "text-[#c49a72]" }
            : { label: "Strong", color: "bg-emerald-500", text: "text-emerald-400" };

  return (
    <div className={`space-y-2.5 ${className}`}>
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-editorial-mono uppercase tracking-[0.1em] text-[var(--text-tertiary)]">
          Password strength
        </span>
        <span className={`font-medium ${meta.text}`}>{meta.label}</span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${meta.color}`}
              initial={{ width: "0%" }}
              animate={{ width: idx < score ? "100%" : "0%" }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
        ))}
      </div>

      <ul className="space-y-1 list-none p-0 m-0 pt-1">
        {checks.map((check) => (
          <li
            key={check.label}
            className={`flex items-center gap-2 text-[11px] ${
              check.passed ? "text-[var(--text-primary)]" : "text-[var(--text-tertiary)]"
            }`}
          >
            {check.passed ? (
              <Check className="w-3 h-3 text-[#c49a72]" />
            ) : (
              <X className="w-3 h-3 text-[var(--text-tertiary)]" />
            )}
            <span>{check.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
