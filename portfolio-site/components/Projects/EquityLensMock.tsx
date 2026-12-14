"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, animate } from "motion/react";
import { EQUITYLENS_SECTORS } from "@/lib/equitylensSnapshot";

// IntersectionObserver hook: the loop only runs while the panel is on screen.
function useInView<T extends HTMLElement>(threshold = 0.15) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!ref.current || typeof IntersectionObserver === "undefined") return;
    const el = ref.current;
    const obs = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

// ─── EquityLens design tokens ───────────────────────────────────────────────

const EL = {
  base: "#0b0f14",
  surface: "#10151c",
  elevated: "#141a22",
  text: "#e8edf2",
  muted: "#9aa7b4",
  accent: "#e2a428",
};

const BANDS = [
  { key: "poor", label: "Poor", colour: "#d65a5e", min: 0 },
  { key: "weak", label: "Weak", colour: "#a8726c", min: 30 },
  { key: "neutral", label: "Neutral", colour: "#6e7c8a", min: 45 },
  { key: "good", label: "Good", colour: "#c4933c", min: 65 },
  { key: "strong", label: "Strong", colour: "#f0b23e", min: 80 },
] as const;

const RATINGS = ["Strong sell", "Sell", "Hold", "Buy", "Strong buy"];

function bandIndex(score: number) {
  let idx = 0;
  BANDS.forEach((b, i) => {
    if (score >= b.min) idx = i;
  });
  return idx;
}

// Featured companies with their real composite scores from the snapshot.
const FEATURED = [
  { symbol: "BHP", name: "BHP Group", sector: "mining", score: 77.6 },
  { symbol: "FMG", name: "Fortescue", sector: "mining", score: 83 },
  { symbol: "CBA", name: "Commonwealth Bank", sector: "financials", score: 77.8 },
  { symbol: "WES", name: "Wesfarmers", sector: "consumer_discretionary", score: 71 },
  { symbol: "CSL", name: "CSL", sector: "healthcare", score: 34.8 },
];

const CYCLE_MS = 3800;
const TOTAL = EQUITYLENS_SECTORS.reduce((n, s) => n + s.scores.length, 0);

export default function EquityLensMock() {
  const [containerRef, inView] = useInView<HTMLDivElement>(0.15);
  const [featIdx, setFeatIdx] = useState(0);
  const [dial, setDial] = useState(0);
  const feat = FEATURED[featIdx];
  const band = bandIndex(feat.score);

  useEffect(() => {
    if (!inView) return;
    const t = setInterval(
      () => setFeatIdx((i) => (i + 1) % FEATURED.length),
      CYCLE_MS
    );
    return () => clearInterval(t);
  }, [inView]);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, Math.round(feat.score), {
      duration: 1.1,
      ease: [0.2, 0.7, 0.2, 1],
      onUpdate: (v) => setDial(Math.round(v)),
    });
    return () => controls.stop();
  }, [featIdx, inView, feat.score]);

  // Arc dial geometry (240° sweep).
  const R = 44;
  const C = 2 * Math.PI * R;
  const sweep = C * (240 / 360);
  const filled = sweep * (dial / 100);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex flex-col"
      style={{ background: "rgba(11, 15, 20, 0.6)" }}
    >
      {/* Top bar */}
      <div
        className="flex items-center justify-between px-4 py-2.5 font-mono text-[9px] tracking-[0.22em] uppercase"
        style={{
          color: "#6e6b62",
          borderBottom: "1px solid rgba(242, 239, 232, 0.06)",
        }}
      >
        <span>PRJ/03 · EQUITYLENS · ASX 300</span>
        <span style={{ color: EL.accent }}>{TOTAL} scored</span>
      </div>

      {/* Market city */}
      <div className="relative px-4 pt-5 pb-3 flex-1 flex flex-col justify-center">
        <div
          className="font-mono text-[9px] tracking-[0.22em] uppercase mb-3"
          style={{ color: EL.muted }}
        >
          The market under the lens
        </div>
        <div
          className="flex items-end gap-x-2 md:gap-x-3 gap-y-3 md:gap-y-5 flex-wrap"
          style={{
            perspective: 700,
          }}
        >
          {EQUITYLENS_SECTORS.map((sector, si) => {
            const active = sector.key === feat.sector;
            return (
              <div
                key={sector.key}
                className="flex flex-col gap-1"
                style={{
                  opacity: active ? 1 : 0.55,
                  transition: "opacity 0.5s ease",
                }}
              >
                <div className="flex items-end gap-[1px] h-[56px] md:h-[130px]">
                  {sector.scores.map((s, i) => (
                    <motion.span
                      key={i}
                      className="block"
                      style={{
                        width: 2,
                        background: BANDS[bandIndex(s)].colour,
                        borderRadius: "1px 1px 0 0",
                      }}
                      initial={{ height: "0%" }}
                      animate={inView ? { height: `${Math.max(4, s)}%` } : { height: "0%" }}
                      transition={{
                        duration: 0.9,
                        delay: si * 0.06 + i * 0.008,
                        ease: [0.2, 0.7, 0.2, 1],
                      }}
                    />
                  ))}
                </div>
                <div
                  className="font-mono text-[7.5px] tracking-[0.08em] uppercase"
                  style={{
                    color: active ? EL.accent : "#5b6672",
                    borderTop: `1px solid ${active ? EL.accent : "rgba(154,167,180,0.2)"}`,
                    paddingTop: 3,
                    maxWidth: Math.max(34, sector.scores.length * 3),
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {sector.name.replace("Consumer ", "Cons. ").replace(" & Resources", "")}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Score card */}
      <div className="px-4 pb-4">
        <div
          className="p-4 grid gap-4 items-center"
          style={{
            gridTemplateColumns: "auto 1fr",
            background: EL.elevated,
            border: "1px solid rgba(154,167,180,0.14)",
            borderRadius: 14,
          }}
        >
          {/* Dial */}
          <div className="relative" style={{ width: 110, height: 100 }}>
            <svg
              width={110}
              height={110}
              viewBox="0 0 110 110"
              style={{ transform: "rotate(150deg)" }}
              aria-hidden
            >
              <circle
                cx={55}
                cy={55}
                r={R}
                fill="none"
                stroke="rgba(154,167,180,0.16)"
                strokeWidth={7}
                strokeDasharray={`${sweep} ${C}`}
                strokeLinecap="round"
              />
              <circle
                cx={55}
                cy={55}
                r={R}
                fill="none"
                stroke={BANDS[bandIndex(dial)].colour}
                strokeWidth={7}
                strokeDasharray={`${filled} ${C}`}
                strokeLinecap="round"
                style={{ transition: "stroke 0.3s ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pb-2">
              <span
                className="font-mono"
                style={{
                  fontSize: 30,
                  fontWeight: 600,
                  color: EL.text,
                  fontVariantNumeric: "tabular-nums",
                  lineHeight: 1,
                }}
              >
                {dial}
              </span>
              <span
                className="font-mono text-[8px] tracking-[0.16em] uppercase mt-1"
                style={{ color: EL.muted }}
              >
                / 100
              </span>
            </div>
          </div>

          {/* Detail */}
          <AnimatePresence mode="wait">
            <motion.div
              key={feat.symbol}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-2 min-w-0"
            >
              <div className="flex items-baseline gap-2">
                <span
                  className="font-mono"
                  style={{ fontSize: 18, fontWeight: 600, color: EL.text }}
                >
                  {feat.symbol}
                </span>
                <span className="truncate" style={{ fontSize: 12, color: EL.muted }}>
                  {feat.name}
                </span>
              </div>

              {/* 5-segment band meter */}
              <div className="flex gap-1">
                {BANDS.map((b, i) => (
                  <motion.span
                    key={b.key}
                    className="block flex-1"
                    style={{ height: 6, borderRadius: 2 }}
                    initial={{ background: "rgba(154,167,180,0.16)" }}
                    animate={{
                      background:
                        i <= band ? BANDS[band].colour : "rgba(154,167,180,0.16)",
                    }}
                    transition={{ delay: 0.3 + i * 0.12, duration: 0.25 }}
                  />
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span
                  className="font-mono text-[10px] tracking-[0.14em] uppercase"
                  style={{ color: BANDS[band].colour }}
                >
                  {BANDS[band].label} · {RATINGS[band]}
                </span>
                <span
                  className="hidden sm:inline font-mono text-[9px] tracking-[0.1em] uppercase"
                  style={{ color: "#5b6672" }}
                >
                  7 ratios · 0 price inputs
                </span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-between mt-3 gap-2 flex-wrap">
          {BANDS.map((b) => (
            <span
              key={b.key}
              className="flex items-center gap-1.5 font-mono text-[8.5px] tracking-[0.12em] uppercase"
              style={{ color: EL.muted }}
            >
              <span
                className="block"
                style={{ width: 8, height: 8, borderRadius: 2, background: b.colour }}
              />
              {b.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
