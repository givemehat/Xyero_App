"use client";

import React, { useEffect, useState } from "react";
import { motion, useScroll, useSpring, useMotionValue, animate } from "motion/react";

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

export function AnimatedStat({ value, suffix = "" }: { value: number; suffix?: string }) {
  const count = useMotionValue(0);
  const [display, setDisplay] = useState("00");

  useEffect(() => {
    const controls = animate(count, value, {
      duration: 1.2,
      ease: EASE_EDITORIAL,
      onUpdate: (latest) => {
        const rounded = Math.round(latest);
        setDisplay(rounded < 10 ? `0${rounded}` : `${rounded}`);
      },
    });
    return () => controls.stop();
  }, [count, value]);

  return (
    <span className="tabular-nums">
      {display}
      {suffix}
    </span>
  );
}

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[2px] origin-left z-50 bg-gradient-to-r from-[#5c4029] via-[#a67647] to-[#c49a72] pointer-events-none"
    />
  );
}

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

export function Reveal({ children, className = "", delay = 0, y = 22 }: RevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: "some" }}
      transition={{ duration: 0.72, delay, ease: EASE_EDITORIAL }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
