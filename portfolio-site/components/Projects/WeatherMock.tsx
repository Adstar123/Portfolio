"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";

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

// ─── Weather states ─────────────────────────────────────────────────────────
// One storm-system spell, walked step by step the way the mod's brain does it:
// it eases in through cloud, peaks, then lets the game's own weather back in.

interface Step {
  kind: string;
  label: string;
  hour: number; // in-game clock
  rain: number; // 0..1 visual rain density
  cloud: number; // 0..1 sky darkness
  lightning: boolean;
  wind: number; // rain slant multiplier
  fair: boolean; // fair spell: the game runs its own weather
  log: string;
}

const STEPS: Step[] = [
  {
    kind: "sunny",
    label: "Sunny",
    hour: 7,
    rain: 0,
    cloud: 0,
    lightning: false,
    wind: 0,
    fair: true,
    log: "fair spell · 11 h · game weather runs",
  },
  {
    kind: "clouds",
    label: "Clouds",
    hour: 18,
    rain: 0,
    cloud: 0.3,
    lightning: false,
    wind: 0,
    fair: false,
    log: "spell: storm system · 26 h",
  },
  {
    kind: "overcast",
    label: "Overcast",
    hour: 21,
    rain: 0,
    cloud: 0.55,
    lightning: false,
    wind: 0,
    fair: false,
    log: "SET_WEATHER_TYPE am_overcast · blend 92s",
  },
  {
    kind: "thunderstorm",
    label: "Thunderstorm",
    hour: 1,
    rain: 0.5,
    cloud: 0.8,
    lightning: true,
    wind: 0.6,
    fair: false,
    log: "SET_WEATHER_TYPE am_thunder_storm · lightning on",
  },
  {
    kind: "tropical",
    label: "Tropical storm",
    hour: 6,
    rain: 0.85,
    cloud: 0.9,
    lightning: true,
    wind: 1,
    fair: false,
    log: "rain at camera 1.00 · holding",
  },
  {
    kind: "hurricane",
    label: "Hurricane",
    hour: 11,
    rain: 1,
    cloud: 1,
    lightning: true,
    wind: 1.6,
    fair: false,
    log: "SET_WEATHER_TYPE am_hurricane · cap 48 h",
  },
  {
    kind: "rain",
    label: "Rain",
    hour: 17,
    rain: 0.4,
    cloud: 0.7,
    lightning: false,
    wind: 0.3,
    fair: false,
    log: "easing out · am_rain",
  },
  {
    kind: "drizzle",
    label: "Drizzle",
    hour: 20,
    rain: 0.12,
    cloud: 0.5,
    lightning: false,
    wind: 0,
    fair: false,
    log: "spell over · CLEAR_WEATHER_TYPE_PERSIST",
  },
];

const BOOT_LINES = [
  "game image found · build 1.0.2.1",
  "script commands bound: 6820 / 6829",
  "8 / 8 engine sites verified",
  "hooked PLAYER_PED_ID · ticking at 30 ms",
];

const STEP_MS = 2600;
const MAX_LOG = 8;

function fmtHour(h: number) {
  return `${String(h).padStart(2, "0")}:00`;
}

function skyGradient(cloud: number) {
  // Lerp from warm clear sky to bruised storm sky.
  const top = [
    Math.round(46 - cloud * 34),
    Math.round(74 - cloud * 58),
    Math.round(110 - cloud * 88),
  ];
  const bottom = [
    Math.round(232 - cloud * 200),
    Math.round(140 - cloud * 112),
    Math.round(84 - cloud * 54),
  ];
  return `linear-gradient(180deg, rgb(${top.join(",")}) 0%, rgb(${bottom.join(
    ","
  )}) 100%)`;
}

export default function WeatherMock() {
  const [stepIdx, setStepIdx] = useState(0);
  const [log, setLog] = useState<{ id: number; text: string }[]>(() =>
    BOOT_LINES.map((text, id) => ({ id, text }))
  );
  const nextId = useRef(BOOT_LINES.length);
  const lastLogged = useRef(-1);
  const [flash, setFlash] = useState(false);
  const [containerRef, inView] = useInView<HTMLDivElement>(0.15);
  const step = STEPS[stepIdx];

  // Advance through the spell while visible.
  useEffect(() => {
    if (!inView) return;
    const t = setInterval(() => {
      setStepIdx((i) => (i + 1) % STEPS.length);
    }, STEP_MS);
    return () => clearInterval(t);
  }, [inView]);

  // Append the log line for each new step.
  useEffect(() => {
    // Guard against the double-run of effects in dev strict mode.
    if (lastLogged.current === stepIdx) return;
    lastLogged.current = stepIdx;
    const text = `${fmtHour(STEPS[stepIdx].hour)}  ${STEPS[stepIdx].log}`;
    const id = nextId.current++;
    setLog((prev) => [...prev, { id, text }].slice(-MAX_LOG));
  }, [stepIdx]);

  // Lightning flashes at random intervals during storms.
  useEffect(() => {
    if (!inView || !step.lightning) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const fire = (delay: number) => {
      timers.push(
        setTimeout(() => {
          setFlash(true);
          timers.push(setTimeout(() => setFlash(false), 120));
        }, delay)
      );
    };
    fire(400 + Math.random() * 600);
    if (step.kind !== "thunderstorm") fire(1500 + Math.random() * 600);
    return () => timers.forEach(clearTimeout);
  }, [stepIdx, inView, step.lightning, step.kind]);

  // Stable rain drops (positions seeded once).
  const drops = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => ({
        left: ((i * 37) % 100) + ((i * 13) % 7) / 7,
        delay: ((i * 53) % 100) / 100,
        dur: 0.45 + ((i * 29) % 30) / 100,
        len: 10 + ((i * 17) % 14),
      })),
    []
  );

  return (
    <div ref={containerRef} className="relative w-full h-full flex flex-col">
      {/* Top bar */}
      <div
        className="flex items-center justify-between px-4 py-2.5 font-mono text-[9px] tracking-[0.22em] uppercase"
        style={{
          color: "#6e6b62",
          borderBottom: "1px solid rgba(242, 239, 232, 0.06)",
        }}
      >
        <span>PRJ/04 · VWE · DLL LOADED</span>
        <span style={{ color: "#ff5b1f" }}>
          {step.fair ? "FAIR SPELL" : "STORM SYSTEM"}
        </span>
      </div>

      {/* Sky stage */}
      <div
        className="relative overflow-hidden"
        style={{
          height: 360,
          background: skyGradient(step.cloud),
          transition: "background 1.2s ease",
        }}
      >
        {/* Sun */}
        <motion.div
          className="absolute rounded-full"
          style={{
            width: 70,
            height: 70,
            right: "18%",
            top: 40,
            background:
              "radial-gradient(circle, #ffd27a 0%, #ff8a3d 55%, rgba(255,91,31,0) 72%)",
          }}
          animate={{ opacity: 1 - step.cloud * 1.3, scale: 1 - step.cloud * 0.2 }}
          transition={{ duration: 1.2 }}
        />

        {/* Cloud bands */}
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="absolute"
            style={{
              top: 10 + i * 34,
              left: 0,
              width: "70%",
              height: 60,
              borderRadius: 999,
              background: `rgba(${30 - i * 6}, ${34 - i * 6}, ${42 - i * 6}, 0.9)`,
              filter: "blur(18px)",
              opacity: Math.max(0, step.cloud * 1.2 - i * 0.2),
              transition: "opacity 1.2s ease",
              animation: `cloud-drift ${14 + i * 5}s linear ${-i * 4}s infinite`,
            }}
          />
        ))}

        {/* Rain */}
        <div
          className="absolute inset-0"
          style={{
            opacity: step.rain,
            transition: "opacity 1s ease",
          }}
        >
          {drops.map((d, i) => (
            <span
              key={i}
              className="absolute top-0"
              style={{
                left: `${d.left}%`,
                width: 1,
                height: d.len,
                background: "rgba(220, 230, 240, 0.55)",
                display: i < 20 + step.rain * 50 ? "block" : "none",
                animation: `rain-fall ${d.dur / (1 + step.wind * 0.3)}s linear ${-d.delay}s infinite`,
              }}
            />
          ))}
        </div>

        {/* Lightning */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "rgba(235, 240, 255, 0.55)",
            opacity: flash ? 1 : 0,
            transition: flash ? "none" : "opacity 0.25s ease-out",
          }}
        />

        {/* Ground line */}
        <div
          className="absolute bottom-0 left-0 right-0"
          style={{
            height: 36,
            background:
              "linear-gradient(180deg, rgba(7,8,10,0) 0%, rgba(7,8,10,0.85) 100%)",
          }}
        />

        {/* Current weather readout */}
        <div className="absolute left-4 bottom-3 flex items-end gap-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={step.kind}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35 }}
            >
              <div
                className="font-mono text-[9px] tracking-[0.22em] uppercase"
                style={{ color: "rgba(242,239,232,0.6)" }}
              >
                {fmtHour(step.hour)} · in-game
              </div>
              <div
                className="font-display"
                style={{
                  fontSize: 28,
                  fontWeight: 500,
                  letterSpacing: "-0.02em",
                  color: "#f2efe8",
                  lineHeight: 1.1,
                }}
              >
                {step.label}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Rain meter */}
        <div className="absolute right-4 bottom-3 flex flex-col items-end gap-1">
          <span
            className="font-mono text-[9px] tracking-[0.18em] uppercase"
            style={{ color: "rgba(242,239,232,0.6)" }}
          >
            Rain at camera
          </span>
          <div
            className="relative"
            style={{
              width: 96,
              height: 4,
              background: "rgba(242,239,232,0.15)",
            }}
          >
            <motion.div
              className="absolute left-0 top-0 bottom-0"
              style={{ background: "#ff5b1f" }}
              animate={{ width: `${step.rain * 100}%` }}
              transition={{ duration: 1 }}
            />
          </div>
        </div>
      </div>

      {/* Spell timeline */}
      <div
        className="px-4 pt-3 pb-2"
        style={{ borderBottom: "1px solid rgba(242, 239, 232, 0.06)" }}
      >
        <div
          className="font-mono text-[9px] tracking-[0.22em] uppercase mb-2 flex justify-between"
          style={{ color: "#6e6b62" }}
        >
          <span>Spell timeline</span>
          <span>14 weather kinds · 4–48 h spells</span>
        </div>
        <div className="flex gap-1">
          {STEPS.map((s, i) => {
            const active = i === stepIdx;
            const past = i < stepIdx;
            return (
              <div key={s.kind} className="flex-1 flex flex-col gap-1">
                <div
                  style={{
                    height: 6,
                    background: active
                      ? "#ff5b1f"
                      : past
                        ? "rgba(255,91,31,0.35)"
                        : "rgba(242,239,232,0.1)",
                    transition: "background 0.4s ease",
                  }}
                />
                <span
                  className="font-mono text-[8px] tracking-[0.08em] uppercase truncate"
                  style={{ color: active ? "#f2efe8" : "#6e6b62" }}
                >
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Log terminal */}
      <div
        className="flex-1 px-4 py-3 font-mono text-[10.5px] leading-[1.7] overflow-hidden"
        style={{ background: "rgba(7, 8, 10, 0.55)", minHeight: 170 }}
      >
        <div
          className="text-[9px] tracking-[0.22em] uppercase mb-1"
          style={{ color: "#6e6b62" }}
        >
          VarIableWeather.log
        </div>
        <AnimatePresence initial={false}>
          {log.map((line, i) => (
            <motion.div
              key={line.id}
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25 }}
              className="truncate"
              style={{
                color: i === log.length - 1 ? "#f2efe8" : "#8a867c",
              }}
            >
              <span style={{ color: "#ff5b1f" }}>›</span> {line.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
