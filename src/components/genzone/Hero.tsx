import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useSiteConfig } from "@/lib/config-context";
import { useGestureShape } from "@/hooks/useGestureShape";
import { DEFAULT_EASTER_EGG_MESSAGES, EasterEggModal } from "@/components/genzone/EasterEggModal";

const DEFAULT_LINES = ["NOT ANOTHER", "CLUB. THIS IS", "GENZONE."];
const DEFAULT_SUBTITLE = "Where creativity gets louder, ideas get bolder, and possibilities have no limits.";
const CELEBRATION_COOLDOWN_MS = 2000;
const KEY_SEQUENCE_WINDOW_MS = 1200;
const EGG_VISIT_STORAGE_KEY = "gz_easter_egg_visit_counts";

type EggFrequencyMode = "many" | "once";

interface EggVisitState {
  lastTier: number;
  counts: [number, number, number];
}

function normalizeEggMode(val: unknown): EggFrequencyMode {
  return typeof val === "string" && val.trim().toLowerCase() === "once" ? "once" : "many";
}

function pickNextEggTier(
  lastTier: number,
  counts: readonly [number, number, number],
  modes: readonly [EggFrequencyMode, EggFrequencyMode, EggFrequencyMode],
): 1 | 2 | 3 | null {
  for (let offset = 1; offset <= 3; offset += 1) {
    const tier = (((lastTier + offset - 1) % 3) + 1) as 1 | 2 | 3;
    const idx = tier - 1;
    const mode = modes[idx] ?? "many";
    const shown = counts[idx] ?? 0;
    if (mode === "many" || shown < 1) {
      return tier;
    }
  }
  return null;
}

export function Hero({
  ready,
  overlayOpen = false,
}: {
  ready: boolean;
  overlayOpen?: boolean | undefined;
}) {
  const ref = useRef<HTMLElement>(null);
  const gestureZoneRef = useRef<HTMLSpanElement>(null);
  const logoZoneRef = useRef<HTMLSpanElement>(null);
  const trailPathRef = useRef<SVGPathElement>(null);
  const logoTrailPathRef = useRef<SVGPathElement>(null);
  const trailGradientId = useId();
  const logoTrailGradientId = useId();
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const yText = useTransform(scrollYProgress, [0, 0.4], [0, reduce ? 0 : -60]);
  const opacityText = useTransform(scrollYProgress, [0, 0.35], [1, 0]);
  const opacityScroll = useTransform(scrollYProgress, [0, 0.25], [1, 0]);
  const scaleLogo = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 1.4]);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [12, -12]), { stiffness: 80, damping: 15 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-14, 14]), { stiffness: 80, damping: 15 });

  const [logoError, setLogoError] = useState(false);
  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const [activeTier, setActiveTier] = useState<1 | 2 | 3>(1);
  const [visitCounts, setVisitCounts] = useState<[number, number, number]>([0, 0, 0]);
  const celebrationOpenRef = useRef(false);
  celebrationOpenRef.current = celebrationOpen;
  const lastTriggeredRef = useRef(0);
  const visitStateRef = useRef<EggVisitState>({ lastTier: 0, counts: [0, 0, 0] });

  const config = useSiteConfig();
  const heroConf = (config["hero_config"] as any) ?? {};
  const siteId = (config["site_identity"] as any) ?? {};
  const lines = [heroConf.line1 || DEFAULT_LINES[0], heroConf.line2 || DEFAULT_LINES[1], heroConf.line3 || DEFAULT_LINES[2]];
  const subtitle = heroConf.subtitle || DEFAULT_SUBTITLE;
  const logoUrl = siteId.logo_url || (config["logo_url"] as string) || null;
  const showLogo = !!logoUrl && !logoError;

  const pickEggMsg = (key: string, fallback: string, legacyKey?: string): string => {
    const val = config[key];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (legacyKey) {
      const legacyVal = config[legacyKey];
      if (typeof legacyVal === "string" && legacyVal.trim()) return legacyVal.trim();
    }
    return fallback;
  };

  const easterEggMessages: readonly [string, string, string] = [
    pickEggMsg("easter_egg_message_1", DEFAULT_EASTER_EGG_MESSAGES[0], "easter_egg_message"),
    pickEggMsg("easter_egg_message_2", DEFAULT_EASTER_EGG_MESSAGES[1]),
    pickEggMsg("easter_egg_message_3", DEFAULT_EASTER_EGG_MESSAGES[2]),
  ];

  const easterEggModes: readonly [EggFrequencyMode, EggFrequencyMode, EggFrequencyMode] = [
    normalizeEggMode(config["easter_egg_mode_1"]),
    normalizeEggMode(config["easter_egg_mode_2"]),
    normalizeEggMode(config["easter_egg_mode_3"]),
  ];
  const modesRef = useRef(easterEggModes);
  modesRef.current = easterEggModes;

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(EGG_VISIT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<EggVisitState>;
      if (
        typeof parsed.lastTier === "number" &&
        Array.isArray(parsed.counts) &&
        parsed.counts.length === 3
      ) {
        const counts: [number, number, number] = [
          Number(parsed.counts[0]) || 0,
          Number(parsed.counts[1]) || 0,
          Number(parsed.counts[2]) || 0,
        ];
        visitStateRef.current = { lastTier: parsed.lastTier, counts };
        setVisitCounts(counts);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const allExhausted = easterEggModes.every(
    (mode, idx) => mode === "once" && (visitCounts[idx] ?? 0) >= 1,
  );

  const activeMessage = easterEggMessages[activeTier - 1] ?? DEFAULT_EASTER_EGG_MESSAGES[0];

  const triggerCelebration = useCallback(() => {
    if (overlayOpen || celebrationOpenRef.current) return;
    const now = performance.now();
    if (lastTriggeredRef.current > 0 && now - lastTriggeredRef.current < CELEBRATION_COOLDOWN_MS) {
      return;
    }

    const nextTier = pickNextEggTier(
      visitStateRef.current.lastTier,
      visitStateRef.current.counts,
      modesRef.current,
    );
    if (!nextTier) return;

    lastTriggeredRef.current = now;
    const nextCounts: [number, number, number] = [...visitStateRef.current.counts] as [
      number,
      number,
      number,
    ];
    nextCounts[nextTier - 1] = (nextCounts[nextTier - 1] ?? 0) + 1;
    const nextState: EggVisitState = { lastTier: nextTier, counts: nextCounts };
    visitStateRef.current = nextState;
    setVisitCounts(nextCounts);
    try {
      window.sessionStorage.setItem(EGG_VISIT_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage write errors
    }

    setActiveTier(nextTier);
    setCelebrationOpen(true);
  }, [overlayOpen]);

  const handleCloseCelebration = useCallback(() => {
    setCelebrationOpen(false);
  }, []);

  useGestureShape({
    targetRef: gestureZoneRef,
    onMatch: triggerCelebration,
    enabled: !overlayOpen && !celebrationOpen && !allExhausted,
    trailPathRef,
  });

  // Also allow drawing "G" directly over the hero GenZone logo medallion (without locking mobile scroll)
  useGestureShape({
    targetRef: logoZoneRef,
    onMatch: triggerCelebration,
    enabled: !overlayOpen && !celebrationOpen && !allExhausted,
    trailPathRef: logoTrailPathRef,
  });

  // Keyboard accessibility fallback: type "g" three times quickly outside inputs/dialogs
  useEffect(() => {
    if (overlayOpen || allExhausted) return;

    let count = 0;
    let firstPressAt = 0;

    const reset = () => {
      count = 0;
      firstPressAt = 0;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (celebrationOpenRef.current) {
        reset();
        return;
      }
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        reset();
        return;
      }

      if (document.querySelector('[role="dialog"]:not([data-easter-egg-modal])')) {
        reset();
        return;
      }

      if (e.key.toLowerCase() === "g") {
        const now = performance.now();
        if (count === 0 || now - firstPressAt > KEY_SEQUENCE_WINDOW_MS) {
          count = 1;
          firstPressAt = now;
        } else {
          count += 1;
        }
        if (count >= 3) {
          reset();
          triggerCelebration();
        }
      } else if (e.key.length === 1 || e.key === "Backspace" || e.key === "Enter") {
        reset();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [overlayOpen, allExhausted, triggerCelebration]);

  return (
    <section
      id="home"
      ref={ref}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      className="relative flex min-h-[100svh] flex-col justify-center gap-6 overflow-hidden px-5 pt-20 pb-10 sm:pt-24 md:pb-20 md:px-16"
    >
      <div className="pointer-events-none absolute -left-40 top-10 h-[30rem] w-[30rem] rounded-full bg-pink/25 blur-[120px]" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-[26rem] w-[26rem] rounded-full bg-cyan/20 blur-[120px]" />
      <div className="pointer-events-none absolute right-1/3 top-1/4 h-40 w-40 rounded-full bg-yellow/15 blur-[80px]" />

      <span className="animate-floaty hidden sm:block absolute left-[8%] top-[22%] h-6 w-6 rotate-12 border-2 border-cyan" />
      <span className="animate-floaty hidden sm:block absolute bottom-[18%] left-[45%] h-4 w-4 rounded-full bg-yellow [animation-delay:-2s]" />
      <span className="animate-floaty absolute right-[8%] top-[14%] font-display text-3xl sm:text-4xl md:right-[12%] md:top-[16%] text-pink [animation-delay:-4s]">✦</span>

      <div className="relative z-10 grid w-full items-center gap-6 sm:gap-8 md:grid-cols-[1.2fr_1fr] md:gap-10">
        <motion.div style={{ y: yText, opacity: opacityText }} className="min-w-0">
          <h1 className="font-display text-[clamp(2.2rem,9.5vw,8.5rem)] font-black leading-[0.9] tracking-tight break-words">
            {lines.map((l, i) =>
              i === 2 ? (
                <span key={i} className="relative block">
                  <span className="block overflow-hidden">
                    <motion.span
                      className="block text-neon"
                      initial={reduce ? false : { y: "105%" }}
                      animate={ready ? { y: 0 } : {}}
                      transition={{ duration: 1, delay: 0.1 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
                    >
                      {l}
                    </motion.span>
                  </span>
                  {!overlayOpen && !allExhausted && (
                    <span
                      ref={gestureZoneRef}
                      data-easter-egg-zone="true"
                      role="presentation"
                      className="block absolute -left-4 -top-12 z-10 h-[200px] w-[220px] sm:-left-10 sm:-top-20 sm:h-[320px] sm:w-[320px]"
                      style={{
                        touchAction: "none",
                        userSelect: "none",
                        WebkitUserSelect: "none",
                        WebkitTouchCallout: "none",
                      }}
                    >
                      <svg
                        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient id={trailGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#FF168A" stopOpacity="0.8" />
                            <stop offset="100%" stopColor="#00D9FF" stopOpacity="0.8" />
                          </linearGradient>
                        </defs>
                        <path
                          ref={trailPathRef}
                          fill="none"
                          stroke={`url(#${trailGradientId})`}
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          style={{ opacity: 0 }}
                        />
                      </svg>
                    </span>
                  )}
                </span>
              ) : (
                <span key={i} className="block overflow-hidden">
                  <motion.span
                    className={`block ${i === 1 ? "text-outline" : ""}`}
                    initial={reduce ? false : { y: "105%" }}
                    animate={ready ? { y: 0 } : {}}
                    transition={{ duration: 1, delay: 0.1 + i * 0.12, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {l}
                  </motion.span>
                </span>
              ),
            )}
          </h1>
          <motion.p
            className="mt-5 max-w-md text-base text-muted-foreground sm:mt-8 sm:text-lg md:text-xl"
            initial={reduce ? false : { opacity: 0 }}
            animate={ready ? { opacity: 1 } : {}}
            transition={{ delay: 0.7, duration: 0.8 }}
          >
            {subtitle}
          </motion.p>
        </motion.div>

        <motion.div
          className="relative mx-auto w-[min(56vw,230px)] sm:w-[min(66vw,340px)] md:w-[min(80vw,520px)] select-none"
          style={{ rotateX: rx, rotateY: ry, scale: scaleLogo, transformPerspective: 900 }}
          initial={reduce ? false : { opacity: 0, scale: 0.6 }}
          animate={ready ? { opacity: 1, scale: 1 } : {}}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="pointer-events-none absolute inset-[10%] animate-spin rounded-full border border-dashed border-cyan/40 [animation-duration:30s]" />
          {showLogo ? (
            <img
              src={logoUrl!}
              alt="GenZone logo"
              draggable={false}
              className="logo-glow pointer-events-none relative w-full mix-blend-screen select-none"
              onError={() => setLogoError(true)}
            />
          ) : (
            <div className="logo-glow pointer-events-none relative flex items-center justify-center py-12 select-none">
              <span className="font-display text-[clamp(2.5rem,10vw,6rem)] font-black tracking-tight text-white">
                GEN<span className="text-neon">ZONE</span>
              </span>
            </div>
          )}
          {!overlayOpen && !allExhausted && (
            <span
              ref={logoZoneRef}
              data-easter-egg-logo-zone="true"
              role="presentation"
              className="absolute inset-[10%] z-10 block sm:inset-0"
              style={{
                touchAction: "none",
                userSelect: "none",
                WebkitUserSelect: "none",
                WebkitTouchCallout: "none",
              }}
            >
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={logoTrailGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FF168A" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#00D9FF" stopOpacity="0.8" />
                  </linearGradient>
                </defs>
                <path
                  ref={logoTrailPathRef}
                  fill="none"
                  stroke={`url(#${logoTrailGradientId})`}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ opacity: 0 }}
                />
              </svg>
            </span>
          )}
        </motion.div>
      </div>

      <motion.a style={{ opacity: opacityScroll }} href="#about" className="relative z-20 mx-auto mt-2 flex flex-col items-center gap-2 md:absolute md:bottom-8 md:left-1/2 md:mt-0 md:-translate-x-1/2 md:gap-3" aria-label="Scroll to explore">
        <span className="font-mono text-[10px] uppercase tracking-[0.4em] text-muted-foreground">Scroll to explore</span>
        <span className="flex h-10 w-6 justify-center rounded-full border-2 border-foreground/60 pt-1.5 md:h-12 md:w-7 md:pt-2">
          <motion.span className="h-2 w-1 rounded-full bg-pink" animate={{ y: [0, 14, 0] }} transition={{ repeat: Infinity, duration: 1.6 }} />
        </span>
      </motion.a>

      <EasterEggModal open={celebrationOpen} message={activeMessage} onClose={handleCloseCelebration} />
    </section>
  );
}
