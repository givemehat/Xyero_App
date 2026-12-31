"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import {
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Shield,
  Check,
  Minus,
  X,
  Mail,
  Copy,
  ChevronDown,
  Search,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { GoogleAuthModal } from "@/components/GoogleAuthModal";
import { VantaHeroBackground } from "@/components/VantaHeroBackground";
import {
  AnimatedStat,
  EASE_EDITORIAL,
  Reveal,
  ScrollProgressBar,
} from "@/components/EditorialMotion";
import { XyroCommandPalette } from "@/components/XyroCommandPalette";
import { ThemeSwitchRise } from "@/components/ui/ThemeSwitchRise";
import { AvatarGroup } from "@/components/ui/AvatarGroup";
import { ActivityHeatmap } from "@/components/ui/ActivityHeatmap";
import { DonutChart } from "@/components/ui/DonutChart";
import { CookieConsent } from "@/components/ui/CookieConsent";

export default function XyroLandingPage() {
  const router = useRouter();
  const { user, openAuthModal } = useAuth();
  const [activeMode, setActiveMode] = useState<"requisitions" | "people">("requisitions");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");

  const CONTACT_EMAIL = "crickeoperations@gmail.com";

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    const onScroll = () => {
      setShowTop(window.scrollY > 650);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    router.push(q ? `/feed?q=${encodeURIComponent(q)}` : "/feed");
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      window.location.href = `mailto:${CONTACT_EMAIL}`;
    }
  };

  const handleEnterApp = () => {
    router.push("/feed");
  };

  const handleSignIn = (mode: "signin" | "signup" = "signin") => {
    if (user) {
      router.push("/feed");
      return;
    }
    openAuthModal(() => router.push("/feed"), mode);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <ScrollProgressBar />

        {/* Top Editorial Bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-1 px-4 sm:px-8 py-2 border-b border-[var(--border-default)] font-editorial-mono text-[10px] tracking-[0.15em] uppercase text-[var(--text-secondary)]">
          <span>XYERO · COMPANY &amp; STUDIO</span>
          <span>FLAGSHIP PRODUCT: RIVQ (SYNQSQUAD.VERCEL.APP)</span>
          <span>EST. 2026</span>
        </div>

        {/* Sticky Masthead Navigation */}
        <header className="sticky top-0 z-40 border-b border-[var(--border-default)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
            <Link href="/" className="flex items-center gap-2.5 no-underline text-inherit group">
              <span className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--text-primary)] text-[var(--bg-canvas)] font-editorial font-bold text-lg border border-[var(--border-highlight)] transition-transform duration-300 group-hover:scale-105">
                X
              </span>
              <span className="font-editorial font-bold text-xl tracking-[0.18em]">XYERO</span>
            </Link>

            <nav className="hidden md:flex items-center gap-7 text-[11px] tracking-[0.12em] uppercase text-[var(--text-secondary)]">
              <a href="#what-we-do" className="hover:text-[var(--text-primary)] transition-colors">
                What We Do
              </a>
              <a href="#why-this-app" className="hover:text-[var(--text-primary)] transition-colors">
                Why RIVQ
              </a>
              <a href="#product" className="hover:text-[var(--text-primary)] transition-colors">
                Product
              </a>
              <a href="#leadership" className="hover:text-[var(--text-primary)] transition-colors">
                Leadership
              </a>
              <a href="#contact" className="hover:text-[var(--text-primary)] transition-colors">
                Contact
              </a>
              <Link href="/feed" className="hover:text-[var(--text-primary)] transition-colors">
                Explore App
              </Link>
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                aria-label="Open quick command palette"
                className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--border-default)] hover:border-[var(--border-highlight)] text-[11px] font-editorial-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search</span>
                <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-tertiary)]">
                  ⌘K
                </kbd>
              </button>

              <ThemeSwitchRise />

              <button
                type="button"
                onClick={() => handleSignIn("signin")}
                className="px-3.5 py-2 rounded-full text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                {user ? "Open Feed" : "Sign In"}
              </button>

              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link
                  href="/feed"
                  className="inline-flex px-4 py-2 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors"
                >
                  Launch RIVQ
                </Link>
              </motion.div>
            </div>
          </div>
        </header>

        <main className="flex-1">
          {/* Hero Section with Vanta-Inspired Interactive Mesh + Motion Choreography */}
          <section className="relative overflow-hidden border-b border-[var(--border-default)]">
            <VantaHeroBackground />
            <div className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-8 pt-7 pb-14">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
                className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--border-default)] font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]"
              >
                <span>00 — COMPANY OVERVIEW</span>
                <span className="hidden sm:inline">IDENTITY · DISCOVERY · COLLABORATION</span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 26, letterSpacing: "0.22em" }}
                animate={{ opacity: 1, y: 0, letterSpacing: "0.14em" }}
                transition={{ duration: 0.9, delay: 0.08, ease: EASE_EDITORIAL }}
                className="font-editorial font-semibold text-center leading-[0.84] border-b border-[var(--border-default)] pt-2 pb-[0.14em] mt-1 mb-6 select-none text-[clamp(4.5rem,15vw,11rem)]"
              >
                XYERO
              </motion.h1>

              <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_0.85fr] gap-10 lg:gap-14 items-start pt-2">
                <div>
                  <motion.p
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.65, delay: 0.2, ease: EASE_EDITORIAL }}
                    className="font-editorial-mono text-[11px] tracking-[0.18em] uppercase mb-3 xyro-shimmer w-fit"
                  >
                    What Xyero Does
                  </motion.p>
                  <motion.h2
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.75, delay: 0.28, ease: EASE_EDITORIAL }}
                    className="font-editorial font-medium leading-[0.98] tracking-[-0.02em] text-[clamp(2.6rem,5vw,4.5rem)] mb-5"
                  >
                    We build <em className="italic font-normal">quiet</em> infrastructure
                    <br />
                    for serious teams.
                  </motion.h2>
                  <motion.p
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, delay: 0.36, ease: EASE_EDITORIAL }}
                    className="text-[var(--text-secondary)] text-base sm:text-[17px] leading-[1.7] max-w-xl mb-8"
                  >
                    <strong className="text-[var(--text-primary)] font-semibold">Xyero</strong> is a
                    product company founded by{" "}
                    <strong className="text-[var(--text-primary)] font-semibold">Rajnish Singh</strong>{" "}
                    to help students, engineers, and researchers find the right collaborator without
                    wading through noisy group chats. Our flagship app,{" "}
                    <strong className="text-[var(--text-primary)] font-semibold">RIVQ</strong>,
                    connects verified builders directly on Gmail.
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.65, delay: 0.44, ease: EASE_EDITORIAL }}
                    className="flex flex-wrap items-center gap-3"
                  >
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={handleEnterApp}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium transition-colors cursor-pointer"
                    >
                      Explore RIVQ App <ArrowRight className="w-4 h-4" />
                    </motion.button>
                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleSignIn("signup")}
                      className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-[var(--border-highlight)] hover:border-[var(--text-primary)] text-[var(--text-primary)] text-sm font-medium transition-colors cursor-pointer"
                    >
                      {user ? "Go to Dashboard" : "Sign In with Google"}
                    </motion.button>
                    <a
                      href="#what-we-do"
                      className="inline-flex items-center gap-1.5 px-4 py-3 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      About Xyero <ArrowDown className="w-3.5 h-3.5" />
                    </a>
                  </motion.div>

                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.6, delay: 0.56 }}
                    className="mt-5 font-editorial-mono text-[11px] tracking-[0.04em] text-[var(--text-tertiary)]"
                  >
                    Explore the company first · Click Explore or Sign In to enter the live directory
                  </motion.p>

                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.65, delay: 0.62, ease: EASE_EDITORIAL }}
                    className="mt-6"
                  >
                    <AvatarGroup />
                  </motion.div>
                </div>

                <motion.aside
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.85, delay: 0.32, ease: EASE_EDITORIAL }}
                  whileHover={{ y: -3 }}
                  className="bg-[var(--bg-surface)]/95 backdrop-blur-sm border border-[var(--border-default)] hover:border-[var(--border-highlight)] transition-colors p-7 sm:p-8"
                >
                  <div className="flex items-center justify-between mb-6">
                    <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                      COMPANY SNAPSHOT
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-editorial-mono text-[10px] tracking-[0.12em] text-[#c49a72]">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#c49a72] opacity-60" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#c49a72]" />
                      </span>
                      LIVE
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="font-editorial text-4xl font-semibold leading-none">
                        <AnimatedStat value={1} />
                      </span>
                      <span className="text-xs text-[var(--text-secondary)] leading-snug">
                        Flagship app live (RIVQ)
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="font-editorial text-4xl font-semibold leading-none">
                        <AnimatedStat value={24} suffix="+" />
                      </span>
                      <span className="text-xs text-[var(--text-secondary)] leading-snug">
                        Active team listings
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="font-editorial text-4xl font-semibold leading-none">
                        <AnimatedStat value={10} suffix="/d" />
                      </span>
                      <span className="text-xs text-[var(--text-secondary)] leading-snug">
                        Anti-spam outreach cap
                      </span>
                    </div>
                  </div>

                  <div className="h-px bg-[var(--border-default)] my-6" />

                  <p className="font-editorial italic text-xl sm:text-[22px] leading-snug mb-5">
                    “Before anyone logs into our app, they should know who we are, why we exist, and
                    what we stand for.”
                  </p>

                  {/* Interactive Quick Search straight into RIVQ */}
                  <form onSubmit={handleQuickSearch} className="mb-4">
                    <div className="flex items-center gap-2 px-3 py-2 border border-[var(--border-highlight)] bg-[var(--bg-canvas)]">
                      <Search className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                      <input
                        type="text"
                        value={quickQuery}
                        onChange={(e) => setQuickQuery(e.target.value)}
                        placeholder="Search SIH, PyTorch, Next.js..."
                        className="flex-1 bg-transparent border-0 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-0"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white font-editorial-mono text-[10px] tracking-[0.06em] uppercase cursor-pointer transition-colors"
                      >
                        Go
                      </button>
                    </div>
                  </form>

                  <div className="flex flex-wrap gap-1.5">
                    {["SIH 2026", "NeurIPS", "PyTorch", "Next.js"].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => router.push(`/feed?q=${encodeURIComponent(tag)}`)}
                        className="font-editorial-mono text-[10px] tracking-[0.08em] px-2.5 py-1 border border-[var(--border-default)] hover:border-[var(--border-highlight)] hover:text-[#c49a72] text-[var(--text-secondary)] transition-colors cursor-pointer"
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </motion.aside>
              </div>
            </div>
          </section>

          {/* Marquee */}
          <div className="border-b border-[var(--border-default)] overflow-hidden py-3.5 whitespace-nowrap">
            <div className="xyro-marquee-track font-editorial-mono text-[11px] tracking-[0.18em] uppercase text-[var(--text-secondary)]">
              {[
                "XYERO COMPANY",
                "✦",
                "HOME OF RIVQ",
                "✦",
                "VERIFIED COLLABORATOR DISCOVERY",
                "✦",
                "SMART INDIA HACKATHON",
                "✦",
                "NEURIPS & ACL RESEARCH",
                "✦",
                "DIRECT GMAIL HANDOFF",
                "✦",
                "XYERO COMPANY",
                "✦",
                "HOME OF RIVQ",
                "✦",
                "VERIFIED COLLABORATOR DISCOVERY",
                "✦",
                "SMART INDIA HACKATHON",
                "✦",
                "NEURIPS & ACL RESEARCH",
                "✦",
                "DIRECT GMAIL HANDOFF",
                "✦",
              ].map((item, idx) => (
                <span key={idx}>{item}</span>
              ))}
            </div>
          </div>

          {/* Section 01: What We Do */}
          <section id="what-we-do" className="max-w-[1320px] mx-auto px-4 sm:px-8 py-20 sm:py-24">
            <Reveal className="mb-12">
              <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                01 — WHAT WE DO
              </span>
              <h2 className="font-editorial font-medium text-[clamp(2.4rem,4.4vw,3.9rem)] leading-[1.02] tracking-[-0.02em] mt-2">
                What Xyero is
                <br />
                really <em className="italic">about.</em>
              </h2>
            </Reveal>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 pt-8 border-t border-[var(--border-default)]">
              <Reveal delay={0.08}>
                <p className="xyro-dropcap font-editorial text-2xl sm:text-[26px] leading-[1.5] m-0">
                  Xyero builds focused, high-trust digital products for ambitious people who want to
                  ship real work together. We don’t build social feeds designed to waste hours. We
                  design clean discovery tools where verified identity, clear skills, and genuine
                  intent come first.
                </p>
              </Reveal>

              <Reveal delay={0.16} className="space-y-5 text-[var(--text-secondary)] text-[15px] leading-[1.75]">
                <p>
                  Whenever a student wants to join a hackathon team or a researcher looks for a
                  co-author, finding the right teammate is usually pure chaos. Scattered Discord
                  channels, dead WhatsApp groups, and anonymous cold messages slow good projects down
                  before they even begin.
                </p>
                <p>
                  <strong className="text-[var(--text-primary)] font-semibold">
                    Xyero exists to fix that first step.
                  </strong>{" "}
                  Our mission is to give builders a calm, curated ecosystem where every introduction
                  starts with trust and moves straight into real work.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 mt-6 border-t border-[var(--border-default)]">
                  <div>
                    <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)] block mb-1">
                      OUR FOCUS
                    </span>
                    <p className="text-[var(--text-primary)] text-sm m-0">
                      High-signal discovery over noisy social networks.
                    </p>
                  </div>
                  <div>
                    <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)] block mb-1">
                      OUR PROMISE
                    </span>
                    <p className="text-[var(--text-primary)] text-sm m-0">
                      Verified people. Clear intent. Zero chat clutter.
                    </p>
                  </div>
                </div>
              </Reveal>
            </div>
          </section>

          {/* Section 02: Why This App Exists */}
          <section
            id="why-this-app"
            className="border-y border-[var(--border-default)] bg-[var(--bg-elevated)] py-20 sm:py-24"
          >
            <div className="max-w-[1320px] mx-auto px-4 sm:px-8">
              <Reveal className="mb-12">
                <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                  02 — WHY THIS APP EXISTS
                </span>
                <h2 className="font-editorial font-medium text-[clamp(2.4rem,4.4vw,3.9rem)] leading-[1.02] tracking-[-0.02em] mt-2">
                  Why we built <em className="italic">RIVQ</em>
                  <br />
                  and what we’re doing.
                </h2>
              </Reveal>

              <div className="grid grid-cols-1 md:grid-cols-3 border border-[var(--border-default)]">
                {[
                  {
                    index: "01",
                    title: "The Problem We Saw",
                    body: "Talented solo developers and researchers struggle to find reliable teammates for events like SIH, ETHGlobal, NASA Space Apps, NeurIPS, and IEEE. Signal gets buried under spam.",
                    tag: "Noisy Team Hunt",
                  },
                  {
                    index: "02",
                    title: "Why RIVQ Is Different",
                    body: "Instead of creating another messaging inbox, RIVQ is a Google-verified two-way directory. Browse open requisitions or publish your availability — then talk directly on Gmail.",
                    tag: "Direct Gmail Model",
                  },
                  {
                    index: "03",
                    title: "What Happens After Login",
                    body: "Once you sign in with Google, the full workspace unlocks: search all live listings, reveal masked Gmail addresses, post requirements, and manage your discoverable profile.",
                    tag: "Full App Access",
                  },
                ].map((step, i) => (
                  <motion.article
                    key={step.index}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{ duration: 0.65, delay: i * 0.1, ease: EASE_EDITORIAL }}
                    className={`p-8 bg-[var(--bg-canvas)] hover:bg-[var(--bg-surface)] transition-colors flex flex-col justify-between gap-5 ${
                      i < 2
                        ? "border-b md:border-b-0 md:border-r border-[var(--border-default)]"
                        : ""
                    }`}
                  >
                    <span className="font-editorial text-5xl text-[var(--text-tertiary)] leading-none">
                      {step.index}
                    </span>
                    <h3 className="font-editorial text-2xl sm:text-[28px] font-medium leading-tight">
                      {step.title}
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed flex-1">
                      {step.body}
                    </p>
                    <span className="pt-4 border-t border-[var(--border-default)] font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)]">
                      {step.tag}
                    </span>
                  </motion.article>
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                <ActivityHeatmap />
                <DonutChart />
              </div>
            </div>
          </section>

          {/* Section 03: Flagship App Modes with Shared-Element layoutId Tabs */}
          <section id="product" className="max-w-[1320px] mx-auto px-4 sm:px-8 py-20 sm:py-24">
            <Reveal className="mb-10">
              <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                03 — OUR FLAGSHIP APP · RIVQ
              </span>
              <h2 className="font-editorial font-medium text-[clamp(2.4rem,4.4vw,3.9rem)] leading-[1.02] tracking-[-0.02em] mt-2">
                One Xyero platform.
                <br />
                <em className="italic">Two</em> ways to connect.
              </h2>
            </Reveal>

            <div className="inline-flex flex-wrap border border-[var(--border-default)] rounded-full p-1 mb-10">
              {(
                [
                  { id: "requisitions", label: "Mode 01 — Open Requisitions" },
                  { id: "people", label: "Mode 02 — Find Squadmates" },
                ] as const
              ).map((tab) => {
                const isActive = activeMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveMode(tab.id)}
                    className={`relative px-5 py-2.5 rounded-full font-editorial-mono text-[11px] tracking-[0.08em] uppercase transition-colors cursor-pointer ${
                      isActive
                        ? "text-[var(--bg-canvas)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="xyroActiveModePill"
                        transition={{ type: "spring", stiffness: 360, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[var(--text-primary)]"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              {activeMode === "requisitions" ? (
                <motion.div
                  key="requisitions"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
                  className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-14 items-center"
                >
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-highlight)] overflow-hidden">
                    <div className="flex items-center gap-1.5 px-4 py-3 border-b border-[var(--border-default)]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-highlight)]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-highlight)]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-highlight)]" />
                      <code className="ml-3 font-editorial-mono text-[11px] text-[var(--text-secondary)]">
                        synqsquad.vercel.app/feed
                      </code>
                    </div>
                    <div className="p-6 space-y-4">
                      <div className="flex flex-wrap gap-2">
                        <span className="text-xs px-3 py-1 rounded-full bg-[var(--accent-primary)] text-white">
                          All (24)
                        </span>
                        {["Hackathons", "Research", "Solo Devs"].map((pill) => (
                          <span
                            key={pill}
                            className="text-xs px-3 py-1 rounded-full border border-[var(--border-default)] text-[var(--text-secondary)]"
                          >
                            {pill}
                          </span>
                        ))}
                      </div>
                      <div className="p-4 border border-[var(--border-default)] bg-[var(--bg-canvas)]">
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <strong className="text-sm">Real-Time Multi-Camera Tracking</strong>
                          <span className="font-editorial-mono text-[10px] px-2 py-0.5 rounded bg-[var(--accent-muted)] text-[#c49a72] border border-[var(--border-highlight)]">
                            Slots: 2
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] m-0">
                          Smart India Hackathon 2026 · Computer Vision, Python, DeepSORT
                        </p>
                      </div>
                      <div className="p-4 border border-[var(--border-default)] bg-[var(--bg-canvas)]">
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <strong className="text-sm">Quantum Optimization for Portfolio Risk</strong>
                          <span className="font-editorial-mono text-[10px] px-2 py-0.5 rounded bg-[var(--accent-muted)] text-[#c49a72] border border-[var(--border-highlight)]">
                            Slots: 1
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] m-0">
                          Research Workshop · Qiskit, Python, Quantitative Finance
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                      ROUTE /FEED
                    </span>
                    <h3 className="font-editorial text-3xl sm:text-4xl font-medium leading-[1.1] mt-2 mb-4">
                      Find open teams actively recruiting right now.
                    </h3>
                    <p className="text-[var(--text-secondary)] text-[15px] leading-[1.7] mb-7">
                      Filter live requisitions by college, hackathon, conference, or stack — from
                      Next.js, PyTorch, and FastAPI to Solidity, C++, ROS2, Figma, and Three.js.
                    </p>
                    <Link
                      href="/feed"
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium transition-colors"
                    >
                      Open Requisitions Feed <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="people"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
                  className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-14 items-center"
                >
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-highlight)] overflow-hidden">
                    <div className="flex items-center gap-1.5 px-4 py-3 border-b border-[var(--border-default)]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-highlight)]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-highlight)]" />
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--border-highlight)]" />
                      <code className="ml-3 font-editorial-mono text-[11px] text-[var(--text-secondary)]">
                        synqsquad.vercel.app/people
                      </code>
                    </div>
                    <div className="p-6 space-y-4">
                      <div className="flex flex-wrap gap-2">
                        <span className="text-xs px-3 py-1 rounded-full bg-[var(--accent-primary)] text-white">
                          Available
                        </span>
                        {["ML / AI", "Full-Stack", "Design"].map((pill) => (
                          <span
                            key={pill}
                            className="text-xs px-3 py-1 rounded-full border border-[var(--border-default)] text-[var(--text-secondary)]"
                          >
                            {pill}
                          </span>
                        ))}
                      </div>
                      <div className="p-4 border border-[var(--border-default)] bg-[var(--bg-canvas)]">
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <strong className="text-sm">Solo Researcher &amp; Systems Builder</strong>
                          <span className="font-editorial-mono text-[10px] px-2 py-0.5 rounded bg-[var(--accent-muted)] text-[#c49a72] border border-[var(--border-highlight)]">
                            Open
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] m-0">
                          Seeking NeurIPS / ACL co-authors · PyTorch, Distributed Training
                        </p>
                      </div>
                      <div className="p-4 border border-[var(--border-default)] bg-[var(--bg-canvas)]">
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <strong className="text-sm">Product Designer &amp; Frontend Engineer</strong>
                          <span className="font-editorial-mono text-[10px] px-2 py-0.5 rounded bg-[var(--accent-muted)] text-[#c49a72] border border-[var(--border-highlight)]">
                            Open
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] m-0">
                          Available for SIH &amp; ETHGlobal · Figma, Next.js, Three.js
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                      ROUTE /PEOPLE
                    </span>
                    <h3 className="font-editorial text-3xl sm:text-4xl font-medium leading-[1.1] mt-2 mb-4">
                      Publish your profile and let leads invite you.
                    </h3>
                    <p className="text-[var(--text-secondary)] text-[15px] leading-[1.7] mb-7">
                      List your skills, availability, and target events once. Verified project leads
                      can discover your profile and send a direct introduction straight to your Gmail.
                    </p>
                    <Link
                      href="/people"
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium transition-colors"
                    >
                      Explore Talent Directory <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Section 04: Why Xyero Beats Alternatives (Competitive Comparison) */}
          <section
            id="compare"
            className="border-y border-[var(--border-default)] bg-[var(--bg-elevated)] py-20 sm:py-24"
          >
            <div className="max-w-[1320px] mx-auto px-4 sm:px-8">
              <Reveal className="mb-12">
                <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                  04 — WHY XYERO · RIVQ
                </span>
                <h2 className="font-editorial font-medium text-[clamp(2.4rem,4.4vw,3.9rem)] leading-[1.02] tracking-[-0.02em] mt-2">
                  Built for the gap
                  <br />
                  <em className="italic">others</em> ignore.
                </h2>
              </Reveal>

              <div className="overflow-x-auto border border-[var(--border-default)] bg-[var(--bg-canvas)]">
                <table className="w-full min-w-[680px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border-highlight)] font-editorial-mono text-[10px] tracking-[0.14em] uppercase text-[var(--text-tertiary)]">
                      <th className="py-4 px-5 font-medium">Capability</th>
                      <th className="py-4 px-5 font-medium text-[#c49a72] bg-[var(--accent-muted)]">
                        Xyero · RIVQ
                      </th>
                      <th className="py-4 px-5 font-medium">Devpost / Unstop</th>
                      <th className="py-4 px-5 font-medium">Discord / WhatsApp</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm">
                    {[
                      {
                        label: "Hackathons + Research Co-Authors",
                        xyro: "yes",
                        portals: "partial",
                        chats: "partial",
                      },
                      {
                        label: "Two-Way Discovery (Teams & Solo Talent)",
                        xyro: "yes",
                        portals: "partial",
                        chats: "no",
                      },
                      {
                        label: "Verified Google Identity Only",
                        xyro: "yes",
                        portals: "partial",
                        chats: "no",
                      },
                      {
                        label: "Zero Chat Clutter — Direct Gmail Handoff",
                        xyro: "yes",
                        portals: "no",
                        chats: "no",
                      },
                      {
                        label: "Built-in 10/Day Anti-Spam Limit",
                        xyro: "yes",
                        portals: "no",
                        chats: "no",
                      },
                      {
                        label: "Masked Email Scraper Protection",
                        xyro: "yes",
                        portals: "partial",
                        chats: "no",
                      },
                    ].map((row) => {
                      const renderCell = (status: string, highlight = false) => {
                        if (status === "yes") {
                          return (
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                                highlight ? "text-[#c49a72]" : "text-[var(--text-primary)]"
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" /> Yes
                            </span>
                          );
                        }
                        if (status === "partial") {
                          return (
                            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                              <Minus className="w-3.5 h-3.5" /> Partial
                            </span>
                          );
                        }
                        return (
                          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-tertiary)]">
                            <X className="w-3.5 h-3.5" /> No
                          </span>
                        );
                      };

                      return (
                        <tr
                          key={row.label}
                          className="border-b last:border-b-0 border-[var(--border-default)]"
                        >
                          <td className="py-4 px-5 text-[var(--text-primary)] font-medium">
                            {row.label}
                          </td>
                          <td className="py-4 px-5 bg-[var(--accent-muted)]">
                            {renderCell(row.xyro, true)}
                          </td>
                          <td className="py-4 px-5">{renderCell(row.portals)}</td>
                          <td className="py-4 px-5">{renderCell(row.chats)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Section 05: Trust & Governance */}
          <section
            id="standards"
            className="max-w-[1320px] mx-auto px-4 sm:px-8 py-20 sm:py-24"
          >
            <div>
              <Reveal className="mb-12">
                <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                  05 — TRUST &amp; GOVERNANCE
                </span>
                <h2 className="font-editorial font-medium text-[clamp(2.4rem,4.4vw,3.9rem)] leading-[1.02] tracking-[-0.02em] mt-2">
                  How Xyero keeps the
                  <br />
                  network <em className="italic">clean.</em>
                </h2>
              </Reveal>

              <div className="border-t border-[var(--border-highlight)]">
                {[
                  {
                    id: "01 / IDENTITY",
                    title: "Google OAuth Only",
                    desc: "Every member connects a verified Google account. No anonymous burner accounts or bots.",
                  },
                  {
                    id: "02 / PRIVACY",
                    title: "Masked Email Protection",
                    desc: "Contact addresses stay hidden behind Reveal Gmail to stop scrapers and spam lists.",
                  },
                  {
                    id: "03 / ANTI-SPAM",
                    title: "10 Connections / Day Cap",
                    desc: "Daily outreach limits keep introductions thoughtful and protect builders from inbox fatigue.",
                  },
                  {
                    id: "04 / PERMISSIONS",
                    title: "Minimum OAuth Scopes",
                    desc: "Xyero never reads, indexes, or sends emails on your behalf. Your inbox stays 100% yours.",
                  },
                ].map((row, idx) => (
                  <motion.div
                    key={row.id}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: "some" }}
                    transition={{ duration: 0.55, delay: idx * 0.06, ease: EASE_EDITORIAL }}
                    className="grid grid-cols-1 md:grid-cols-[0.8fr_1fr_1.8fr] gap-2 md:gap-8 items-baseline py-7 border-b border-[var(--border-default)]"
                  >
                    <span className="font-editorial-mono text-[11px] tracking-[0.14em] uppercase text-[var(--text-tertiary)]">
                      {row.id}
                    </span>
                    <strong className="font-editorial text-2xl font-medium">{row.title}</strong>
                    <p className="text-[var(--text-secondary)] text-sm sm:text-[15px] m-0">
                      {row.desc}
                    </p>
                  </motion.div>
                ))}
              </div>
            </div>
          </section>

          {/* Section 06: Leadership & Founders */}
          <section id="leadership" className="max-w-[1320px] mx-auto px-4 sm:px-8 py-20 sm:py-24">
            <Reveal className="mb-12">
              <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                06 — LEADERSHIP &amp; FOUNDERS
              </span>
              <h2 className="font-editorial font-medium text-[clamp(2.4rem,4.4vw,3.9rem)] leading-[1.02] tracking-[-0.02em] mt-2">
                Built by a focused
                <br />
                <em className="italic">founding</em> trio.
              </h2>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  initials: "RS",
                  tag: "FOUNDER & CREATOR",
                  name: "Rajnish Singh",
                  role: "Founder · Product & Vision",
                  bio: "Founded and built Xyero and its flagship app RIVQ from the ground up — shaping the product philosophy, user experience, and mission to make collaborator discovery calm, verified, and high-signal.",
                  label: "FOCUS",
                  owns: "Product Vision · Design · Direction",
                  primary: true,
                },
                {
                  initials: "AS",
                  tag: "CO-FOUNDER · TECH",
                  name: "Ashish",
                  role: "Co-Founder · Technical Lead",
                  bio: "Responsible for all technical details across the Xyero ecosystem — system architecture, platform reliability, security standards, Google OAuth verification, and engineering execution.",
                  label: "OWNS",
                  owns: "Technical Details · Architecture · Security",
                  primary: false,
                },
                {
                  initials: "YG",
                  tag: "CO-FOUNDER · BUSINESS",
                  name: "Yugansh",
                  role: "Co-Founder · Business & Growth",
                  bio: "Handles all business queries, partnerships, hackathon collaborations, institutional outreach, and growth initiatives for Xyero and RIVQ.",
                  label: "OWNS",
                  owns: "Business Queries · Partnerships · Growth",
                  primary: false,
                },
              ].map((person, idx) => (
                <motion.article
                  key={person.name}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.68, delay: idx * 0.1, ease: EASE_EDITORIAL }}
                  whileHover={{ y: -5 }}
                  className={`p-8 flex flex-col gap-4 border transition-colors ${
                    person.primary
                      ? "border-[var(--border-highlight)] bg-gradient-to-b from-[#8c6239]/[0.14] to-[var(--bg-surface)]"
                      : "bg-[var(--bg-surface)] border-[var(--border-default)] hover:border-[var(--border-highlight)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1">
                    <span className="w-12 h-12 rounded-full border border-[var(--border-highlight)] bg-[var(--bg-canvas)] flex items-center justify-center font-editorial text-xl font-semibold tracking-[0.06em]">
                      {person.initials}
                    </span>
                    <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                      {person.tag}
                    </span>
                  </div>
                  <h3 className="font-editorial text-3xl font-medium leading-none m-0">
                    {person.name}
                  </h3>
                  <p className="font-editorial-mono text-[11px] tracking-[0.08em] text-[var(--accent-primary)] -mt-2 m-0">
                    {person.role}
                  </p>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed flex-1 m-0">
                    {person.bio}
                  </p>
                  <div className="pt-4 border-t border-[var(--border-default)] flex flex-col gap-1">
                    <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)]">
                      {person.label}
                    </span>
                    <span className="text-xs sm:text-sm">{person.owns}</span>
                  </div>
                </motion.article>
              ))}
            </div>
          </section>

          {/* Section 06: Inquiries & Contact */}
          <section
            id="contact"
            className="border-y border-[var(--border-default)] bg-[var(--bg-elevated)] py-20 sm:py-24"
          >
            <div className="max-w-[1320px] mx-auto px-4 sm:px-8">
              <Reveal className="mb-12">
                <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                  07 — INQUIRIES &amp; CONTACT
                </span>
                <h2 className="font-editorial font-medium text-[clamp(2.4rem,4.4vw,3.9rem)] leading-[1.02] tracking-[-0.02em] mt-2">
                  Reach the right
                  <br />
                  <em className="italic">person</em> directly.
                </h2>
                <div className="mt-6 inline-flex flex-wrap items-center gap-3 px-4 py-2.5 border border-[var(--border-highlight)] bg-[var(--bg-canvas)]">
                  <Mail className="w-4 h-4 text-[#c49a72]" />
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="font-editorial-mono text-xs sm:text-sm text-[var(--text-primary)] hover:underline"
                  >
                    {CONTACT_EMAIL}
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-default)] hover:border-[var(--border-highlight)] font-editorial-mono text-[10px] tracking-[0.1em] uppercase text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="w-3 h-3 text-[#c49a72]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
              </Reveal>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <motion.article
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                  whileHover={{ y: -3 }}
                  className="bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--border-highlight)] transition-colors p-8 flex flex-col items-start gap-3"
                >
                  <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-tertiary)]">
                    BUSINESS QUERIES
                  </span>
                  <h3 className="font-editorial text-3xl font-medium m-0">Talk to Yugansh</h3>
                  <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] max-w-md mb-3">
                    For partnerships, hackathon collaborations, campus chapters, sponsorships, and
                    general business inquiries.
                  </p>
                  <a
                    href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                      "Business Inquiry for Yugansh — Xyero"
                    )}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[var(--border-highlight)] hover:border-[var(--text-primary)] text-xs font-medium transition-colors"
                  >
                    Email Yugansh <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </motion.article>

                <motion.article
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.65, delay: 0.1, ease: EASE_EDITORIAL }}
                  whileHover={{ y: -3 }}
                  className="bg-[var(--bg-canvas)] border border-[var(--border-default)] hover:border-[var(--border-highlight)] transition-colors p-8 flex flex-col items-start gap-3"
                >
                  <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-tertiary)]">
                    TECHNICAL DETAILS
                  </span>
                  <h3 className="font-editorial text-3xl font-medium m-0">Talk to Ashish</h3>
                  <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] max-w-md mb-3">
                    For technical architecture questions, integrations, bug reports, security
                    disclosures, and platform details.
                  </p>
                  <a
                    href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
                      "Technical Inquiry for Ashish — Xyero"
                    )}`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[var(--border-highlight)] hover:border-[var(--text-primary)] text-xs font-medium transition-colors"
                  >
                    Email Ashish <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </motion.article>
              </div>
            </div>
          </section>

          {/* Section 07: Roadmap */}
          <section id="roadmap" className="max-w-[1320px] mx-auto px-4 sm:px-8 py-20 sm:py-24">
            <Reveal className="mb-12">
              <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                08 — COMPANY ROADMAP
              </span>
              <h2 className="font-editorial font-medium text-[clamp(2.4rem,4.4vw,3.9rem)] leading-[1.02] tracking-[-0.02em] mt-2">
                Where Xyero is
                <br />
                <em className="italic">headed</em> next.
              </h2>
            </Reveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  phase: "PHASE 01 · LIVE",
                  title: "RIVQ Core Directory",
                  desc: "Two-way matchmaking for hackathon teams, research co-authors, and solo devs with direct Gmail handoff.",
                },
                {
                  phase: "PHASE 02 · NEXT",
                  title: "Smart Team Matching",
                  desc: "Role-complementarity scoring so builders see the strongest teammate matches before sending an invite.",
                },
                {
                  phase: "PHASE 03 · VISION",
                  title: "Xyero Builder Ecosystem",
                  desc: "Campus chapters, verified project track records, and dedicated discovery hubs for flagship global events.",
                },
              ].map((item, idx) => (
                <motion.article
                  key={item.phase}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: "some" }}
                  transition={{ duration: 0.65, delay: idx * 0.1, ease: EASE_EDITORIAL }}
                  whileHover={{ y: -3 }}
                  className="bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--border-highlight)] transition-colors p-8"
                >
                  <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)]">
                    {item.phase}
                  </span>
                  <h3 className="font-editorial text-2xl sm:text-[26px] font-medium mt-3 mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed m-0">
                    {item.desc}
                  </p>
                </motion.article>
              ))}
            </div>
          </section>

          {/* Section 08: Quick FAQ Accordion */}
          <section
            id="faq"
            className="border-t border-[var(--border-default)] bg-[var(--bg-canvas)] py-20 sm:py-24"
          >
            <div className="max-w-[920px] mx-auto px-4 sm:px-8">
              <Reveal className="mb-12 text-center">
                <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                  09 — FREQUENTLY ASKED
                </span>
                <h2 className="font-editorial font-medium text-[clamp(2.2rem,4vw,3.4rem)] leading-[1.05] mt-2">
                  Questions before you <em className="italic">begin.</em>
                </h2>
              </Reveal>

              <div className="border-t border-[var(--border-default)]">
                {[
                  {
                    q: "Is Xyero & RIVQ free to use?",
                    a: "Yes. Browsing the company overview, exploring open listings, posting team requirements, and connecting on verified Gmail are free for students, developers, and researchers.",
                  },
                  {
                    q: "Does RIVQ read or send emails from my Gmail account?",
                    a: "Never. Google OAuth uses minimum identity scopes only to verify you are a real person. When you click Connect, it simply opens a prefilled Gmail compose draft in your own inbox.",
                  },
                  {
                    q: "How is this different from Devpost, Unstop, or Discord?",
                    a: "Devpost and Unstop tie matching to single events, while Discord groups are full of anonymous spam. RIVQ unifies hackathons and research paper co-authoring across events with masked emails and a 10/day outreach cap.",
                  },
                  {
                    q: "Who do I contact for business or technical queries?",
                    a: "Email crickeoperations@gmail.com directly — Yugansh handles all business queries and partnerships, while Ashish oversees all technical details, architecture, and security.",
                  },
                ].map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q} className="border-b border-[var(--border-default)]">
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full py-6 flex items-center justify-between gap-4 text-left cursor-pointer group"
                      >
                        <span className="font-editorial text-xl sm:text-2xl font-medium group-hover:text-[#c49a72] transition-colors">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-300 ${
                            isOpen ? "rotate-180 text-[#c49a72]" : ""
                          }`}
                        />
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
                            className="overflow-hidden"
                          >
                            <p className="pb-6 text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed m-0">
                              {item.a}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Closing CTA */}
          <section className="text-center py-24 px-4 sm:px-8 border-t border-[var(--border-default)] bg-[var(--bg-elevated)]">
            <Reveal>
              <span className="font-editorial-mono text-[11px] tracking-[0.16em] uppercase text-[var(--text-secondary)]">
                BUILD WITH XYERO
              </span>
              <h2 className="font-editorial font-medium text-[clamp(2.6rem,5vw,4.4rem)] leading-[1.02] max-w-3xl mx-auto mt-3 mb-9">
                Clear mission. Verified people.
                <br />
                <em className="italic">Real</em> collaboration.
              </h2>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                  <Link
                    href="/feed"
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white text-sm font-medium transition-colors"
                  >
                    Explore RIVQ Feed <ArrowRight className="w-4 h-4" />
                  </Link>
                </motion.div>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => handleSignIn("signup")}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full border border-[var(--border-highlight)] hover:border-[var(--text-primary)] text-sm font-medium transition-colors cursor-pointer"
                >
                  Sign In with Google
                </motion.button>
              </div>
            </Reveal>
          </section>
        </main>

        {/* Editorial Footer */}
        <footer className="border-t border-[var(--border-default)] bg-[var(--bg-canvas)]">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-8 pt-14 pb-10">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.8fr] gap-12 pb-12 border-b border-[var(--border-default)]">
              <div>
                <div className="font-editorial font-semibold text-5xl tracking-[0.14em] mb-3">
                  XYERO
                </div>
                <p className="text-sm text-[var(--text-secondary)] max-w-xs leading-relaxed">
                  Building high-trust discovery and collaboration products for hackathons, research,
                  and solo builders. Home of{" "}
                  <strong className="text-[var(--text-primary)]">RIVQ</strong>.
                </p>
                <div className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] mt-4">
                  <Shield className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>Google OAuth verified. Direct Gmail only.</span>
                </div>
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="block font-editorial-mono text-[11px] text-[#c49a72] hover:underline mt-3"
                >
                  {CONTACT_EMAIL}
                </a>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-sm">
                <div className="flex flex-col gap-2.5">
                  <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)] mb-1">
                    COMPANY
                  </span>
                  <a href="#what-we-do" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    What We Do
                  </a>
                  <a href="#why-this-app" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Why RIVQ
                  </a>
                  <a href="#leadership" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Leadership
                  </a>
                  <a href="#contact" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Contact
                  </a>
                </div>

                <div className="flex flex-col gap-2.5">
                  <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)] mb-1">
                    PLATFORM
                  </span>
                  <Link href="/feed" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Feed &amp; Search
                  </Link>
                  <Link href="/people" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Find Squadmates
                  </Link>
                  <Link href="/how-it-works" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    How It Works
                  </Link>
                  <Link href="/about" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    About
                  </Link>
                </div>

                <div className="flex flex-col gap-2.5">
                  <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)] mb-1">
                    SUPPORT
                  </span>
                  <Link href="/faq" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    FAQ
                  </Link>
                  <Link href="/support" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Support
                  </Link>
                  <Link href="/report" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Report
                  </Link>
                </div>

                <div className="flex flex-col gap-2.5">
                  <span className="font-editorial-mono text-[10px] tracking-[0.16em] uppercase text-[var(--text-tertiary)] mb-1">
                    LEGAL
                  </span>
                  <Link href="/privacy" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Privacy
                  </Link>
                  <Link href="/terms" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Terms
                  </Link>
                  <Link href="/disclaimers" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Disclaimers
                  </Link>
                  <Link href="/guidelines" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                    Guidelines
                  </Link>
                </div>
              </div>
            </div>

            <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 font-editorial-mono text-[11px] text-[var(--text-tertiary)]">
              <span>© {new Date().getFullYear()} XYERO · synqsquad.vercel.app</span>
              <span>Founded by Rajnish Singh · Co-founded by Ashish &amp; Yugansh</span>
            </div>
          </div>
        </footer>

        {/* Back-to-Top Floating Pill */}
        <AnimatePresence>
          {showTop && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2 }}
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="Back to top"
              className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--bg-surface)]/95 backdrop-blur-md border border-[var(--border-highlight)] text-[var(--text-primary)] font-editorial-mono text-[10px] tracking-[0.12em] uppercase shadow-lg hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
            >
              <ArrowUp className="w-3.5 h-3.5 text-[#c49a72]" />
              <span>Top</span>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Command Palette (Cmd+K / Ctrl+K) */}
        <XyroCommandPalette
          open={cmdOpen}
          onClose={() => setCmdOpen(false)}
          onOpenAuth={() => handleSignIn("signup")}
        />

        {/* Cookie & Privacy Consent Toast */}
        <CookieConsent />

        {/* Existing Google OAuth Modal */}
        <GoogleAuthModal />
      </div>
    </MotionConfig>
  );
}
