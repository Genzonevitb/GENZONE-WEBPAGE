import { motion, useReducedMotion, useTransform } from "motion/react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useSiteConfig, useText } from "@/lib/config-context";
import { useGestureShape } from "@/hooks/useGestureShape";
import { DEFAULT_EASTER_EGG_MESSAGES, EasterEggModal } from "@/components/genzone/EasterEggModal";
import {
  DEFAULT_HERO_SCROLL3D_CONFIG,
  Scroll3D,
  Scroll3DCamera,
  Scroll3DLayer,
  Scroll3DStage,
  Scroll3DTrack,
  useOptionalScroll3D,
  useScroll3D,
} from "@/components/genzone/Scroll3D";
import { TextRing, type TextRingSegment } from "@/components/genzone/TextRing";
import {
  HeroMarqueeProvider,
  SpiralMarquee,
  SpiralMarqueeFlat,
} from "@/components/genzone/SpiralMarquee";

const DEFAULT_LINES = ["NOT ANOTHER", "CLUB. THIS IS", "GENZONE."];
const DEFAULT_SUBTITLE =
  "Where creativity gets louder, ideas get bolder, and possibilities have no limits.";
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

function pickHeroText(
  typedVal: string,
  confVal: unknown,
  flatVal: unknown,
  fallback: string,
): string {
  if (typedVal.trim().length > 0) return typedVal.trim();
  if (typeof confVal === "string" && confVal.trim().length > 0) return confVal.trim();
  if (typeof flatVal === "string" && flatVal.trim().length > 0) return flatVal.trim();
  return fallback;
}

function HeroInner({
  ready,
  overlayOpen = false,
}: {
  ready: boolean;
  overlayOpen?: boolean | undefined;
}) {
  const logoZoneRef = useRef<HTMLSpanElement>(null);
  const logoTrailPathRef = useRef<SVGPathElement>(null);
  const logoTrailGradientId = useId();
  const reduce = useReducedMotion();
  const { config, active, isMobile, inView, zScale, progress, stageFade } = useScroll3D();

  const [viewport, setViewport] = useState({ vw: 1280, vh: 800 });
  useEffect(() => {
    const sync = () => setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  // Scroll choreography transforms
  const opacityScrollCue = useTransform(progress, [0, 0.14], [1, 0]);
  const scrollCueOpacityCombined = useTransform([opacityScrollCue, stageFade], ([a, b]) => {
    return (typeof a === "number" ? a : 1) * (typeof b === "number" ? b : 1);
  });
  const subtitleOpacity = useTransform(progress, [0, 0.2, 0.36], [1, 1, 0]);
  const subtitleOpacityCombined = useTransform([subtitleOpacity, stageFade], ([a, b]) => {
    return (typeof a === "number" ? a : 1) * (typeof b === "number" ? b : 1);
  });
  const subtitleY = useTransform(progress, [0, 0.15, 0.45], [0, 0, -24]);

  const ringWordsFade = useTransform(progress, [0, 0.08, 0.24], [1, 1, 0]);
  const ringOpacity = useTransform([ringWordsFade, stageFade], ([a, b]) => {
    return (typeof a === "number" ? a : 1) * (typeof b === "number" ? b : 1);
  });

  // Ring orbits smoothly across 180°..360° total scroll rotation (default 270°)
  const scrollSweepDeg = Math.max(180, Math.min(360, config.rotationAmount || 270));
  const ringScrollRotation = useTransform(progress, [0.08, 0.5], [0, scrollSweepDeg]);

  // Soft centre glow flash right as logo covers and parts to reveal About (0.55..0.86)
  const flashOpacity = useTransform(progress, [0, 0.55, 0.7, 0.86], [0, 0, 0.36, 0]);
  const flashOpacityCombined = useTransform([flashOpacity, stageFade], ([a, b]) => {
    return (typeof a === "number" ? a : 0) * (typeof b === "number" ? b : 1);
  });
  const flashScale = useTransform(progress, [0.55, 0.86], [0.5, 2.2]);

  const [logoError, setLogoError] = useState(false);
  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const [activeTier, setActiveTier] = useState<1 | 2 | 3>(1);
  const [visitCounts, setVisitCounts] = useState<[number, number, number]>([0, 0, 0]);
  const celebrationOpenRef = useRef(false);
  celebrationOpenRef.current = celebrationOpen;
  const lastTriggeredRef = useRef(0);
  const visitStateRef = useRef<EggVisitState>({ lastTier: 0, counts: [0, 0, 0] });

  const siteConf = useSiteConfig();
  const heroConf = (siteConf["hero_config"] as Record<string, unknown> | undefined) ?? {};
  const siteId = (siteConf["site_identity"] as Record<string, unknown> | undefined) ?? {};

  const textLine1 = useText("hero.line1", "");
  const textLine2 = useText("hero.line2", "");
  const textLine3 = useText("hero.line3", "");
  const textSubtitle = useText("hero.subtitle", "");

  const line1 = pickHeroText(
    textLine1,
    heroConf["line1"],
    siteConf["hero_line_1"],
    DEFAULT_LINES[0]!,
  );
  const line2 = pickHeroText(
    textLine2,
    heroConf["line2"],
    siteConf["hero_line_2"],
    DEFAULT_LINES[1]!,
  );
  const line3 = pickHeroText(
    textLine3,
    heroConf["line3"],
    siteConf["hero_line_3"],
    DEFAULT_LINES[2]!,
  );
  const lines = useMemo(() => [line1, line2, line3], [line1, line2, line3]);
  const fullHeadline = useMemo(() => lines.join(" "), [lines]);

  const ringSegments: TextRingSegment[] = useMemo(
    () => [
      { text: line1, className: "text-foreground" },
      { text: line2, className: "text-outline" },
      { text: line3, className: "text-neon" },
    ],
    [line1, line2, line3],
  );

  const subtitle = pickHeroText(
    textSubtitle,
    heroConf["subtitle"],
    siteConf["hero_subtitle"],
    DEFAULT_SUBTITLE,
  );
  const rawSiteLogo = siteId["logo_url"];
  const logoUrl =
    (typeof rawSiteLogo === "string" && rawSiteLogo) || (siteConf["logo_url"] as string) || null;
  const showLogo = !!logoUrl && !logoError;

  // Derived viewport radius (~0.32 * min(vw, 1.6 * vh)) for desktop; compact safe radius on mobile
  const ringRadius = useMemo(() => {
    const raw = 0.32 * Math.min(viewport.vw, 1.6 * viewport.vh);
    if (isMobile) {
      return Math.round(Math.min(148, Math.max(132, raw * 1.06)));
    }
    return Math.round(Math.max(250, raw));
  }, [viewport.vw, viewport.vh, isMobile]);

  const pickEggMsg = (key: string, fallback: string, legacyKey?: string): string => {
    const val = siteConf[key];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (legacyKey) {
      const legacyVal = siteConf[legacyKey];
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
    normalizeEggMode(siteConf["easter_egg_mode_1"]),
    normalizeEggMode(siteConf["easter_egg_mode_2"]),
    normalizeEggMode(siteConf["easter_egg_mode_3"]),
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
    targetRef: logoZoneRef,
    onMatch: triggerCelebration,
    enabled: !overlayOpen && !celebrationOpen && !allExhausted,
    trailPathRef: logoTrailPathRef,
    boundsShape: "rect",
    rebindKey: `${showLogo}-${!overlayOpen && !allExhausted}`,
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

  const use3DRing = active && !reduce;
  const staticHeadlineClass =
    "text-center font-display font-black leading-[0.96] tracking-tight text-[clamp(1.75rem,7.2vw,2.75rem)] md:text-[clamp(2.4rem,4.6vw,4.5rem)]";

  const heroOverlay = (
    <div className="pointer-events-none absolute inset-0 z-20">
      {/* Centred subtitle pinned cleanly below the ring */}
      <motion.p
        className="pointer-events-none absolute bottom-[118px] left-1/2 w-[min(90vw,34rem)] -translate-x-1/2 text-center text-sm text-muted-foreground sm:bottom-[132px] sm:text-base md:text-lg"
        style={
          use3DRing
            ? {
                opacity: subtitleOpacityCombined,
                y: subtitleY,
              }
            : {}
        }
        initial={reduce ? false : { opacity: 0 }}
        animate={ready ? { opacity: 1 } : { opacity: 0 }}
        transition={{ delay: 0.35, duration: 0.7 }}
      >
        {subtitle}
      </motion.p>

      {/* Scroll cue fades out right as user starts scrolling */}
      <motion.a
        style={{ opacity: use3DRing ? scrollCueOpacityCombined : 1 }}
        href="#about"
        className="pointer-events-auto absolute bottom-[68px] left-1/2 flex -translate-x-1/2 items-center gap-2.5 sm:bottom-[78px]"
        aria-label="Scroll to explore"
      >
        <span className="font-mono text-[10px] uppercase tracking-[0.35em] text-muted-foreground">
          Scroll
        </span>
        <span className="flex h-7 w-4.5 justify-center rounded-full border border-foreground/60 pt-1">
          <motion.span
            className="h-1.5 w-0.5 rounded-full bg-pink"
            animate={reduce ? { y: 0 } : { y: [0, 9, 0] }}
            transition={{ repeat: Infinity, duration: 1.6 }}
          />
        </span>
      </motion.a>

      {/* Original crisp flat CSS marquee bar at rest (crossfades smoothly into 3D belt on scroll) */}
      <SpiralMarqueeFlat />

      <EasterEggModal
        open={celebrationOpen}
        message={activeMessage}
        onClose={handleCloseCelebration}
      />
    </div>
  );

  return (
    <HeroMarqueeProvider>
      <Scroll3DTrack id="home" className="relative z-20">
        <Scroll3DStage ariaLabel="Hero" overlay={heroOverlay}>
          {/* ONE centred camera group anchored at viewport 50% 50% */}
          <Scroll3DCamera>
            {/* FAR LAYER: symmetric radial ambient glow */}
            <Scroll3DLayer
              layer="glow"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
              style={{ gridArea: "1 / 1" }}
            >
              <div className="pointer-events-none relative flex h-full w-full items-center justify-center">
                <div className="pointer-events-none relative h-[min(80vw,44rem)] w-[min(80vw,44rem)]">
                  <div
                    className="absolute -left-16 top-0 h-[28rem] w-[28rem]"
                    style={{
                      background:
                        "radial-gradient(closest-side, rgba(255,22,138,0.16) 0%, rgba(255,22,138,0.05) 55%, transparent 100%)",
                    }}
                  />
                  <div
                    className="absolute -right-16 bottom-0 h-[26rem] w-[26rem]"
                    style={{
                      background:
                        "radial-gradient(closest-side, rgba(0,217,255,0.14) 0%, rgba(0,217,255,0.04) 55%, transparent 100%)",
                    }}
                  />
                  <div
                    className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2"
                    style={{
                      background:
                        "radial-gradient(closest-side, rgba(255,213,0,0.08) 0%, transparent 100%)",
                    }}
                  />
                </div>
              </div>
            </Scroll3DLayer>

            {/* Soft pass-through glow flash triggered only when passing through the logo (0.55..0.86) */}
            {use3DRing && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none h-72 w-72"
                style={{
                  gridArea: "1 / 1",
                  background:
                    "radial-gradient(closest-side, rgba(255,255,255,0.6) 0%, rgba(255,22,138,0.2) 45%, transparent 100%)",
                  opacity: flashOpacityCombined,
                  scale: flashScale,
                  transformOrigin: "50% 50%",
                }}
              />
            )}

            {/* NEAREST LAYER: ambient particles around the perimeter */}
            {use3DRing && !isMobile && (
              <Scroll3DLayer
                layer="sparkles"
                className="pointer-events-none absolute inset-0"
                style={{ gridArea: "1 / 1" }}
              >
                <div className="pointer-events-none relative h-full w-full">
                  <span className="animate-floaty absolute left-[12%] top-[24%] h-5 w-5 rotate-12 border-2 border-cyan" />
                  <span className="animate-floaty absolute bottom-[28%] left-[18%] h-3.5 w-3.5 rounded-full bg-yellow [animation-delay:-2s]" />
                  <span className="animate-floaty absolute right-[13%] top-[22%] font-display text-3xl text-pink [animation-delay:-4s]">
                    ✦
                  </span>
                  <span className="animate-floaty absolute bottom-[26%] right-[16%] h-4 w-4 rounded-full border border-pink/70 [animation-delay:-1s]" />
                </div>
              </Scroll3DLayer>
            )}

            {/* CENTRED 3D COMPOSITION (Logo at z=logoZ, TextRing + SpiralMarquee orbiting in true Z-depth) */}
            <div
              className="relative grid place-items-center"
              style={{
                gridArea: "1 / 1",
                transformStyle: "preserve-3d",
                transformOrigin: "50% 50%",
              }}
            >
              {/* MID LAYER: circular-cropped GenZone logo at exact screen centre */}
              <Scroll3DLayer
                layer="logo"
                className="relative w-[min(36vw,136px)] sm:w-[min(24vw,210px)] lg:w-[min(18vw,250px)] select-none"
                style={{ gridArea: "1 / 1" }}
              >
                <motion.div
                  className="relative w-full"
                  initial={reduce ? false : { opacity: 0, scale: 0.78 }}
                  animate={ready ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.78 }}
                  transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                >
                  <div
                    className="pointer-events-none absolute -inset-[28%]"
                    style={{
                      background:
                        "radial-gradient(closest-side, rgba(255,22,138,0.14) 0%, rgba(0,217,255,0.08) 48%, transparent 100%)",
                    }}
                  />
                  <div className="pointer-events-none absolute -inset-[5%] animate-spin rounded-full border border-dashed border-cyan/35 [animation-duration:30s]" />

                  {showLogo ? (
                    <div
                      className="relative aspect-square w-full overflow-hidden rounded-full select-none"
                      style={{ borderRadius: "50%", overflow: "hidden" }}
                    >
                      <img
                        src={logoUrl!}
                        alt="GenZone logo"
                        draggable={false}
                        className="pointer-events-none h-full w-full rounded-full object-cover select-none"
                        onError={() => setLogoError(true)}
                      />
                    </div>
                  ) : (
                    <div className="pointer-events-none relative flex aspect-square items-center justify-center rounded-full border border-white/10 bg-black/50 p-5 select-none">
                      <span className="font-display text-[clamp(1.2rem,3.2vw,2.4rem)] font-black tracking-tight text-white">
                        GEN<span className="text-neon">ZONE</span>
                      </span>
                    </div>
                  )}

                  {!overlayOpen && !allExhausted && (
                    <span
                      ref={logoZoneRef}
                      data-easter-egg-logo-zone="true"
                      data-easter-egg-symbol="G"
                      role="presentation"
                      className={
                        showLogo
                          ? "pointer-events-auto absolute left-[11%] top-[14%] z-20 block h-[40%] w-[35%] rounded-2xl"
                          : "pointer-events-auto absolute left-[4%] top-[20%] z-20 block h-[60%] w-[18%] rounded-xl"
                      }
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
                          <linearGradient
                            id={logoTrailGradientId}
                            x1="0%"
                            y1="0%"
                            x2="100%"
                            y2="100%"
                          >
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
              </Scroll3DLayer>

              {/* NEAR LAYER: 3D cylindrical TextRing orbiting the logo (opacity & rotation applied per glyph) */}
              {use3DRing && (
                <Scroll3DLayer
                  layer="words"
                  fadeOnLeaf={false}
                  className="pointer-events-none relative flex items-center justify-center"
                  style={{ gridArea: "1 / 1" }}
                >
                  <TextRing
                    text={fullHeadline}
                    segments={ringSegments}
                    radius={ringRadius}
                    arc={300}
                    speed={20}
                    mode={isMobile ? "words" : "chars"}
                    scrollRotation={ringScrollRotation}
                    scrollOpacity={ringOpacity}
                    backOpacity={0.3}
                    initialAngle={-12}
                    tiltX={isMobile ? 14 : 15}
                    paused={!inView || !ready}
                    height={isMobile ? "3.5rem" : "5.5rem"}
                    letterSpacing={isMobile ? "0.02em" : "0.06em"}
                    style={{
                      fontSize: isMobile
                        ? "clamp(0.95rem, 4.1vw, 1.12rem)"
                        : "clamp(1.35rem, 2.4vw, 2.35rem)",
                    }}
                  />
                </Scroll3DLayer>
              )}

              {/* 3D Scroll-Controlled Spiral Marquee Belt inside same preserve-3d space */}
              <SpiralMarquee style={{ gridArea: "1 / 1" }} />

              {/* Semantic / Reduced-motion headline */}
              <h1
                className={
                  use3DRing ? "sr-only" : `${staticHeadlineClass} mt-6 max-w-[min(92vw,44rem)] px-4`
                }
                style={{
                  overflowWrap: "normal",
                  wordBreak: "keep-all",
                  hyphens: "none",
                }}
              >
                {lines.map((lineText, lineIdx) => {
                  const words = lineText.trim().split(/\s+/).filter(Boolean);
                  const lineColorClass =
                    lineIdx === 1 ? "text-outline" : lineIdx === 2 ? "text-neon pr-[0.06em]" : "";
                  return (
                    <span key={lineIdx} className="block">
                      {words.map((word, wIdx) => (
                        <span key={`${lineIdx}-${wIdx}`} className="inline">
                          <span className={`inline-block whitespace-nowrap ${lineColorClass}`}>
                            {word}
                          </span>
                          {wIdx < words.length - 1 ? " " : ""}
                        </span>
                      ))}
                    </span>
                  );
                })}
              </h1>
            </div>
          </Scroll3DCamera>
        </Scroll3DStage>
      </Scroll3DTrack>
    </HeroMarqueeProvider>
  );
}

export function Hero({
  ready,
  overlayOpen = false,
}: {
  ready: boolean;
  overlayOpen?: boolean | undefined;
}) {
  const existingCtx = useOptionalScroll3D();
  if (existingCtx) {
    return <HeroInner ready={ready} overlayOpen={overlayOpen} />;
  }
  return (
    <Scroll3D config={DEFAULT_HERO_SCROLL3D_CONFIG} ready={ready}>
      <HeroInner ready={ready} overlayOpen={overlayOpen} />
    </Scroll3D>
  );
}
