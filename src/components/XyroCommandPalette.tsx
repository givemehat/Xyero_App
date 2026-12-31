"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  ArrowRight,
  Sun,
  Moon,
  Mail,
  Users,
  Compass,
  Shield,
  HelpCircle,
  X,
  Check,
} from "lucide-react";
import { useTheme } from "@/context/ThemeContext";
import { EASE_EDITORIAL } from "@/components/EditorialMotion";

interface CommandItem {
  id: string;
  label: string;
  group: string;
  hint?: string;
  icon: React.ReactNode;
  action: () => void;
}

interface XyroCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenAuth: () => void;
}

export function XyroCommandPalette({ open, onClose, onOpenAuth }: XyroCommandPaletteProps) {
  const router = useRouter();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);

  const CONTACT_EMAIL = "crickeoperations@gmail.com";

  useEffect(() => {
    if (!open) {
      setQuery("");
      setCopied(false);
    }
  }, [open]);

  const items: CommandItem[] = useMemo(
    () => [
      {
        id: "feed",
        label: "Explore RIVQ Feed (Requisitions)",
        group: "App",
        hint: "/feed",
        icon: <Compass className="w-4 h-4" />,
        action: () => {
          onClose();
          router.push("/feed");
        },
      },
      {
        id: "people",
        label: "Find Squadmates (Talent Directory)",
        group: "App",
        hint: "/people",
        icon: <Users className="w-4 h-4" />,
        action: () => {
          onClose();
          router.push("/people");
        },
      },
      {
        id: "signin",
        label: "Sign In with Google",
        group: "App",
        hint: "OAuth",
        icon: <Shield className="w-4 h-4" />,
        action: () => {
          onClose();
          onOpenAuth();
        },
      },
      {
        id: "what-we-do",
        label: "What Xyero Does",
        group: "Navigate",
        hint: "01",
        icon: <ArrowRight className="w-4 h-4" />,
        action: () => {
          onClose();
          document.getElementById("what-we-do")?.scrollIntoView({ behavior: "smooth" });
        },
      },
      {
        id: "compare",
        label: "Why Xyero Beats Alternatives",
        group: "Navigate",
        hint: "04",
        icon: <ArrowRight className="w-4 h-4" />,
        action: () => {
          onClose();
          document.getElementById("compare")?.scrollIntoView({ behavior: "smooth" });
        },
      },
      {
        id: "leadership",
        label: "Leadership (Rajnish, Ashish, Yugansh)",
        group: "Navigate",
        hint: "06",
        icon: <Users className="w-4 h-4" />,
        action: () => {
          onClose();
          document.getElementById("leadership")?.scrollIntoView({ behavior: "smooth" });
        },
      },
      {
        id: "contact",
        label: "Contact & Business / Tech Inquiries",
        group: "Navigate",
        hint: "07",
        icon: <Mail className="w-4 h-4" />,
        action: () => {
          onClose();
          document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
        },
      },
      {
        id: "faq",
        label: "Frequently Asked Questions",
        group: "Navigate",
        hint: "09",
        icon: <HelpCircle className="w-4 h-4" />,
        action: () => {
          onClose();
          document.getElementById("faq")?.scrollIntoView({ behavior: "smooth" });
        },
      },
      {
        id: "copy-email",
        label: copied ? "Copied crickeoperations@gmail.com" : "Copy Contact Email",
        group: "Actions",
        hint: CONTACT_EMAIL,
        icon: copied ? <Check className="w-4 h-4 text-[#c49a72]" /> : <Mail className="w-4 h-4" />,
        action: async () => {
          try {
            await navigator.clipboard.writeText(CONTACT_EMAIL);
            setCopied(true);
            window.setTimeout(() => onClose(), 700);
          } catch {
            window.location.href = `mailto:${CONTACT_EMAIL}`;
          }
        },
      },
      {
        id: "theme",
        label: `Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} Theme`,
        group: "Actions",
        hint: "Theme",
        icon: resolvedTheme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />,
        action: () => {
          toggleTheme();
          onClose();
        },
      },
    ],
    [copied, onClose, onOpenAuth, resolvedTheme, router, toggleTheme]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.hint && item.hint.toLowerCase().includes(q))
    );
  }, [items, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-[var(--bg-canvas)] border border-[var(--border-highlight)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-default)]">
              <Search className="w-4 h-4 text-[var(--text-tertiary)] shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to section, open RIVQ feed, toggle theme, copy email..."
                className="flex-1 bg-transparent border-0 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-0"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close command palette"
                className="p-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[340px] overflow-y-auto py-2">
              {filtered.length === 0 ? (
                <p className="px-4 py-8 text-center text-xs font-editorial-mono text-[var(--text-tertiary)]">
                  No matching commands for &ldquo;{query}&rdquo;
                </p>
              ) : (
                filtered.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 text-sm text-[var(--text-primary)]">
                      <span className="text-[#c49a72]">{item.icon}</span>
                      <span>{item.label}</span>
                    </span>
                    <span className="font-editorial-mono text-[10px] tracking-[0.08em] text-[var(--text-tertiary)]">
                      {item.hint}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="flex items-center justify-between px-4 py-2 border-t border-[var(--border-default)] bg-[var(--bg-surface)] font-editorial-mono text-[10px] text-[var(--text-tertiary)]">
              <span>XYERO COMMAND</span>
              <span>ESC TO CLOSE</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
