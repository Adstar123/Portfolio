"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";

// In-game capture with the mod running, cut from a single play session.
// Segment start times (s) match the crossfades in public/media/vwe-storm.mp4.
const SEGMENTS = [
  { start: 0, label: "Storm rolling in" },
  { start: 4.2, label: "Thunder overhead" },
  { start: 8.1, label: "Into the storm" },
  { start: 12, label: "Night storm" },
];

export default function WeatherMock() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [seg, setSeg] = useState(0);

  // Only play while the panel is on screen.
  useEffect(() => {
    const el = wrapRef.current;
    const video = videoRef.current;
    if (!el || !video || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { threshold: 0.15 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  function onTime() {
    const t = videoRef.current?.currentTime ?? 0;
    let idx = 0;
    SEGMENTS.forEach((s, i) => {
      if (t >= s.start) idx = i;
    });
    if (idx !== seg) setSeg(idx);
  }

  return (
    <div ref={wrapRef} className="relative w-full h-full flex flex-col">
      {/* Top bar */}
      <div
        className="relative z-10 flex items-center justify-between px-4 py-2.5 font-mono text-[9px] tracking-[0.22em] uppercase"
        style={{
          color: "#6e6b62",
          borderBottom: "1px solid rgba(242, 239, 232, 0.06)",
          background: "rgba(7, 8, 10, 0.6)",
        }}
      >
        <span>PRJ/04 · VWE · IN-GAME CAPTURE</span>
        <span className="flex items-center gap-2" style={{ color: "#ff5b1f" }}>
          <span
            className="block w-1.5 h-1.5 rounded-full"
            style={{ background: "#ff5b1f", animation: "pulse-dot 2s infinite" }}
          />
          Mod running
        </span>
      </div>

      {/* Footage */}
      <div className="relative flex-1 overflow-hidden" style={{ minHeight: 420 }}>
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          poster="/media/vwe-storm-poster.jpg"
          muted
          loop
          playsInline
          preload="metadata"
          onTimeUpdate={onTime}
          aria-label="In-game footage of a storm rolling in over the water, thunder overhead, then driving through a night storm"
        >
          <source src="/media/vwe-storm.webm" type="video/webm" />
          <source src="/media/vwe-storm.mp4" type="video/mp4" />
        </video>

        {/* Bottom fade + caption */}
        <div
          className="absolute inset-x-0 bottom-0 h-32 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, rgba(7,8,10,0) 0%, rgba(7,8,10,0.85) 100%)",
          }}
        />
        <div className="absolute left-4 right-4 bottom-4 flex items-end justify-between gap-4">
          <AnimatePresence mode="wait">
            <motion.span
              key={seg}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35 }}
              className="font-display"
              style={{
                fontSize: 24,
                fontWeight: 500,
                letterSpacing: "-0.02em",
                color: "#f2efe8",
                lineHeight: 1.1,
              }}
            >
              {SEGMENTS[seg].label}
            </motion.span>
          </AnimatePresence>
          <div className="flex gap-1 pb-1.5">
            {SEGMENTS.map((s, i) => (
              <span
                key={s.label}
                className="block h-[3px] w-5"
                style={{
                  background: i === seg ? "#ff5b1f" : "rgba(242,239,232,0.25)",
                  transition: "background 0.3s ease",
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
