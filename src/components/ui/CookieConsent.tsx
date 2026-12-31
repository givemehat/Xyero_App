"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { Shield } from "lucide-react";

const STORAGE_KEY = "xyro_cookie_consent_v1";

/**
 * Minimal DPDP / GDPR cookie consent toast inspired by @uiarc/cookie-consent.
 */
export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        const timer = window.setTimeout(() => setVisible(true), 1400);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleChoice = (choice: "accepted" | "essential") => {
    try {
      localStorage.setItem(STORAGE_KEY, choice);
    } catch {
      // ignore
    }
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label="Privacy & cookie preferences"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-5 left-5 right-5 sm:right-auto sm:max-w-sm z-40 border border-[var(--border-highlight)] bg-[var(--bg-surface)]/95 backdrop-blur-md p-4 shadow-2xl"
        >
          <div className="flex items-start gap-2.5 mb-3">
            <Shield className="w-4 h-4 text-[#c49a72] shrink-0 mt-0.5" />
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed m-0">
              Xyero uses only essential cookies for Google OAuth sign-in and theme
              preferences. Read our{" "}
              <Link href="/privacy" className="text-[var(--text-primary)] underline">
                Privacy Policy
              </Link>
              .
            </p>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => handleChoice("essential")}
              className="px-3 py-1.5 rounded-full border border-[var(--border-default)] hover:border-[var(--border-highlight)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              Essential Only
            </button>
            <button
              type="button"
              onClick={() => handleChoice("accepted")}
              className="px-3.5 py-1.5 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-[11px] font-medium cursor-pointer transition-colors"
            >
              Accept
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
