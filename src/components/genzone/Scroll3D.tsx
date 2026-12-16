import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionStyle,
  type MotionValue,
} from "motion/react";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

export type Scroll3DPreset = "fly-through" | "zoom-in" | "tunnel" | "subtle";
export type Scroll3DMobileMode = "full" | "light" | "off";

export interface Scroll3DLayerConfig {
  zStart: number;
  zEnd: number;
  speed: number;
  fadeStart: number;
  fadeEnd: number;
  scaleEnd?: number;
  blurMax?: number;
}

export interface Scroll3DNextSectionConfig {
  zStart: number;
  zEnd: number;
  scaleStart: number;
  scaleEnd: number;
  fadeStart: number;
  fadeEnd: number;
}

export interface Scroll3DConfig {
  enabled: boolean;
  preset: Scroll3DPreset;
  intensity: number;
  depth: number;
  perspective: number;
  scrollLengthVh: number;
  wordStagger: number;
  rotationAmount: number;
  fadeAmount: number;
  blurAmount: number;
  mouseTiltEnabled: boolean;
  mouseTiltStrength: number;
  mobileMode: Scroll3DMobileMode;
  spring: {
    stiffness: number;
    damping: number;
    mass: number;
  };
  layers: {
    glow: Scroll3DLayerConfig;
    logo: Scroll3DLayerConfig;
    words: Scroll3DLayerConfig;
    sparkles: Scroll3DLayerConfig;
    nextSection: Scroll3DNextSectionConfig;
  };
}

export const SCROLL3D_PRESETS: Record<
  Scroll3DPreset,
  {
    intensity: number;
    depth: number;
    perspective: number;
    wordStagger: number;
    rotationAmount: number;
    fadeAmount: number;
    blurAmount: number;
    logoZEnd: number;
    logoScaleEnd: number;
    wordsZEnd: number;
    wordsScaleEnd: number;
    sparklesZEnd: number;
  }
> = {
  "fly-through": {
    intensity: 100,
    depth: 900,
    perspective: 1200,
    wordStagger: 0.04,
    rotationAmount: 270,
    fadeAmount: 1,
    blurAmount: 6,
    logoZEnd: 160,
    logoScaleEnd: 6,
    wordsZEnd: 320,
    wordsScaleEnd: 1.25,
    sparklesZEnd: 460,
  },
  "zoom-in": {
    intensity: 85,
    depth: 780,
    perspective: 1100,
    wordStagger: 0.025,
    rotationAmount: 180,
    fadeAmount: 1,
    blurAmount: 4,
    logoZEnd: 140,
    logoScaleEnd: 5,
    wordsZEnd: 260,
    wordsScaleEnd: 1.2,
    sparklesZEnd: 380,
  },
  tunnel: {
    intensity: 100,
    depth: 1050,
    perspective: 950,
    wordStagger: 0.05,
    rotationAmount: 360,
    fadeAmount: 1,
    blurAmount: 6,
    logoZEnd: 220,
    logoScaleEnd: 6,
    wordsZEnd: 420,
    wordsScaleEnd: 1.35,
    sparklesZEnd: 560,
  },
  subtle: {
    intensity: 60,
    depth: 540,
    perspective: 1400,
    wordStagger: 0.03,
    rotationAmount: 180,
    fadeAmount: 0.9,
    blurAmount: 3,
    logoZEnd: 90,
    logoScaleEnd: 4,
    wordsZEnd: 180,
    wordsScaleEnd: 1.12,
    sparklesZEnd: 260,
  },
};

export function mergeHeroScroll3DConfig(raw: unknown): Scroll3DConfig {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_HERO_SCROLL3D_CONFIG;
  }
  const obj = raw as Partial<Scroll3DConfig>;
  const rawLayers = (obj.layers ?? {}) as Partial<Scroll3DConfig["layers"]>;

  return {
    ...DEFAULT_HERO_SCROLL3D_CONFIG,
    ...obj,
    spring: {
      ...DEFAULT_HERO_SCROLL3D_CONFIG.spring,
      ...(obj.spring ?? {}),
    },
    layers: {
      glow: { ...DEFAULT_HERO_SCROLL3D_CONFIG.layers.glow, ...(rawLayers.glow ?? {}) },
      logo: { ...DEFAULT_HERO_SCROLL3D_CONFIG.layers.logo, ...(rawLayers.logo ?? {}) },
      words: { ...DEFAULT_HERO_SCROLL3D_CONFIG.layers.words, ...(rawLayers.words ?? {}) },
      sparkles: {
        ...DEFAULT_HERO_SCROLL3D_CONFIG.layers.sparkles,
        ...(rawLayers.sparkles ?? {}),
      },
      nextSection: {
        ...DEFAULT_HERO_SCROLL3D_CONFIG.layers.nextSection,
        ...(rawLayers.nextSection ?? {}),
      },
    },
  };
}

export const DEFAULT_HERO_SCROLL3D_CONFIG: Scroll3DConfig = {
  enabled: true,
  preset: "fly-through",
  intensity: 100,
  depth: 820,
  perspective: 1200,
  scrollLengthVh: 250,
  wordStagger: 0.04,
  rotationAmount: 270,
  fadeAmount: 1,
  blurAmount: 4,
  mouseTiltEnabled: true,
  mouseTiltStrength: 3.5,
  mobileMode: "light",
  spring: {
    stiffness: 240,
    damping: 30,
    mass: 0.25,
  },
  layers: {
    glow: {
      zStart: -140,
      zEnd: 80,
      speed: 0.45,
      fadeStart: 0.7,
      fadeEnd: 0.85,
      scaleEnd: 1.35,
      blurMax: 0,
    },
    logo: {
      zStart: 0,
      zEnd: 90,
      speed: 0.9,
      fadeStart: 0.7,
      fadeEnd: 0.84,
      scaleEnd: 2.25,
      blurMax: 4,
    },
    words: {
      zStart: 40,
      zEnd: 200,
      speed: 1.15,
      fadeStart: 0.62,
      fadeEnd: 0.76,
      scaleEnd: 1.2,
      blurMax: 0,
    },
    sparkles: {
      zStart: 100,
      zEnd: 280,
      speed: 1.35,
      fadeStart: 0.6,
      fadeEnd: 0.74,
      scaleEnd: 1.5,
      blurMax: 0,
    },
    nextSection: {
      zStart: -800,
      zEnd: 0,
      scaleStart: 0.85,
      scaleEnd: 1,
      fadeStart: 0.85,
      fadeEnd: 1,
    },
  },
};

interface Scroll3DContextValue {
  config: Scroll3DConfig;
  ready: boolean;
  active: boolean;
  isMobile: boolean;
  reduceMotion: boolean;
  inView: boolean;
  showExtraLayers: boolean;
  zScale: number;
  blurEnabled: boolean;
  progress: MotionValue<number>;
  rawScrollProgress: MotionValue<number>;
  stageFade: MotionValue<number>;
  maxScrollPx: MotionValue<number>;
  mouseX: MotionValue<number>;
  mouseY: MotionValue<number>;
  trackEl: HTMLElement | null;
  stageRef: React.RefObject<HTMLDivElement | null>;
  emergeRef: React.RefObject<HTMLDivElement | null>;
  registerTrack: (el: HTMLElement | null) => void;
}

const Scroll3DContext = createContext<Scroll3DContextValue | null>(null);

export function useOptionalScroll3D(): Scroll3DContextValue | null {
  return useContext(Scroll3DContext);
}

export function useScroll3D(): Scroll3DContextValue {
  const ctx = useContext(Scroll3DContext);
  if (!ctx) {
    throw new Error("useScroll3D must be used inside a <Scroll3D> provider.");
  }
  return ctx;
}

interface Scroll3DProps {
  config?: Scroll3DConfig;
  ready?: boolean;
  progressOverride?: MotionValue<number>;
  children: ReactNode;
}

export function Scroll3D({
  config = DEFAULT_HERO_SCROLL3D_CONFIG,
  ready = true,
  progressOverride,
  children,
}: Scroll3DProps) {
  const reduceMotion = Boolean(useReducedMotion());
  const [isMobile, setIsMobile] = useState(false);
  const [inView, setInView] = useState(true);
  const [trackEl, setTrackEl] = useState<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const emergeRef = useRef<HTMLDivElement | null>(null);
  const trackTargetRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const registerTrack = (el: HTMLElement | null) => {
    trackTargetRef.current = el;
    setTrackEl((prev) => (prev === el ? prev : el));
  };

  useEffect(() => {
    if (!trackEl || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      (entries) => {
        setInView(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0 },
    );
    obs.observe(trackEl);
    return () => obs.disconnect();
  }, [trackEl]);

  const { scrollYProgress } = useScroll({
    target: trackTargetRef,
    offset: ["start start", "end end"],
  });

  const active = config.enabled && !reduceMotion && !(isMobile && config.mobileMode === "off");

  const smoothedScroll = useSpring(scrollYProgress, {
    stiffness: config.spring.stiffness,
    damping: config.spring.damping,
    mass: config.spring.mass,
  });

  const readyFactor = useMotionValue(ready ? 1 : 0);
  useEffect(() => {
    readyFactor.set(ready && active ? 1 : 0);
  }, [ready, active, readyFactor]);

  const gatedScroll = useTransform([smoothedScroll, readyFactor], ([s, f]) => {
    const scrollVal = typeof s === "number" ? s : 0;
    const factorVal = typeof f === "number" ? f : 0;
    return scrollVal * factorVal;
  });

  const rawProgress = progressOverride ?? gatedScroll;
  const stageFade = useTransform(rawProgress, [0.8, 0.9], [1, reduceMotion ? 1 : 0]);
  const maxScrollPx = useMotionValue(1350);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  useEffect(() => {
    if (!trackEl) return;
    const measure = () => {
      const h = trackEl.getBoundingClientRect().height;
      const vh = window.innerHeight || 900;
      maxScrollPx.set(Math.max(1, h - vh));
    };
    measure();
    window.addEventListener("resize", measure);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(trackEl);
    return () => {
      window.removeEventListener("resize", measure);
      ro?.disconnect();
    };
  }, [trackEl, config.scrollLengthVh, active, maxScrollPx]);

  const domStateRef = useRef({ stagePe: "", vis: "", pe: "", act: "" });

  // Hand pointer & visibility control cleanly between Hero stage (z-20) and About (z-10 behind logo)
  useMotionValueEvent(rawProgress, "change", (latest) => {
    const sPe = latest >= 0.86 ? "none" : "auto";
    if (stageRef.current && domStateRef.current.stagePe !== sPe) {
      domStateRef.current.stagePe = sPe;
      stageRef.current.style.pointerEvents = sPe;
    }
    if (emergeRef.current && active) {
      const vis = latest <= 0.5 ? "hidden" : "visible";
      const pe = latest >= 0.98 ? "auto" : "none";
      const act = latest >= 0.8 ? "true" : "false";
      if (domStateRef.current.vis !== vis) {
        domStateRef.current.vis = vis;
        emergeRef.current.style.visibility = vis;
      }
      if (domStateRef.current.pe !== pe) {
        domStateRef.current.pe = pe;
        emergeRef.current.style.pointerEvents = pe;
      }
      if (domStateRef.current.act !== act) {
        domStateRef.current.act = act;
        emergeRef.current.dataset["emergeActive"] = act;
      }
    }
  });

  useEffect(() => {
    const cur = rawProgress.get();
    if (stageRef.current) {
      stageRef.current.style.pointerEvents = active && cur >= 0.86 ? "none" : "auto";
    }
    if (emergeRef.current) {
      if (!active) {
        emergeRef.current.style.visibility = "visible";
        emergeRef.current.style.pointerEvents = "auto";
        emergeRef.current.dataset["emergeActive"] = "true";
      } else {
        emergeRef.current.style.visibility = cur <= 0.5 ? "hidden" : "visible";
        emergeRef.current.style.pointerEvents = cur >= 0.98 ? "auto" : "none";
        emergeRef.current.dataset["emergeActive"] = cur >= 0.8 ? "true" : "false";
      }
    }
  }, [active, rawProgress]);

  const zScale = useMemo(() => {
    if (!active) return 0;
    const mobileScale = isMobile && config.mobileMode === "light" ? 0.5 : 1;
    const intensityScale = Math.max(0, Math.min(100, config.intensity)) / 100;
    const depthScale = Math.max(100, config.depth) / 900;
    return mobileScale * intensityScale * depthScale;
  }, [active, isMobile, config.mobileMode, config.intensity, config.depth]);

  const blurEnabled = active && !isMobile && config.blurAmount > 0;
  const showExtraLayers = !isMobile || config.mobileMode === "full";

  const value = useMemo<Scroll3DContextValue>(
    () => ({
      config,
      ready,
      active,
      isMobile,
      reduceMotion,
      inView,
      showExtraLayers,
      zScale,
      blurEnabled,
      progress: rawProgress,
      rawScrollProgress: progressOverride ?? scrollYProgress,
      stageFade,
      maxScrollPx,
      mouseX,
      mouseY,
      trackEl,
      stageRef,
      emergeRef,
      registerTrack,
    }),
    [
      config,
      ready,
      active,
      isMobile,
      reduceMotion,
      inView,
      showExtraLayers,
      zScale,
      blurEnabled,
      rawProgress,
      progressOverride,
      scrollYProgress,
      stageFade,
      maxScrollPx,
      mouseX,
      mouseY,
      trackEl,
    ],
  );

  return <Scroll3DContext.Provider value={value}>{children}</Scroll3DContext.Provider>;
}

export function Scroll3DTrack({
  id,
  className,
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const { config, active, registerTrack } = useScroll3D();
  const trackStyle: CSSProperties | undefined = active
    ? { height: `${config.scrollLengthVh}dvh` }
    : undefined;

  return (
    <div ref={registerTrack} className={className} style={trackStyle}>
      {/* Scroll-spy sentinel spans pre-handover portion so scrolling back up re-activates #home */}
      {id && (
        <span
          id={id}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 w-px"
          style={{ height: active ? "152dvh" : "100%" }}
        />
      )}
      {children}
    </div>
  );
}

export function Scroll3DStage({
  className,
  children,
  overlay,
  ariaLabel,
  preview = false,
}: {
  className?: string;
  children: ReactNode;
  overlay?: ReactNode | undefined;
  ariaLabel?: string | undefined;
  preview?: boolean;
}) {
  const { config, ready, active, isMobile, reduceMotion, progress, mouseX, mouseY, stageRef } =
    useScroll3D();

  const strength = active && !isMobile && config.mouseTiltEnabled ? config.mouseTiltStrength : 0;
  const clampedStrength = Math.max(0, Math.min(4, strength));

  const scrollTiltFade = useTransform(progress, [0, 0.2], [1, 0]);
  const rawRx = useTransform([mouseY, scrollTiltFade], ([y, f]) => {
    const ny = typeof y === "number" ? y : 0;
    const nf = typeof f === "number" ? f : 1;
    return -ny * 2 * clampedStrength * nf;
  });
  const rawRy = useTransform([mouseX, scrollTiltFade], ([x, f]) => {
    const nx = typeof x === "number" ? x : 0;
    const nf = typeof f === "number" ? f : 1;
    return nx * 2 * clampedStrength * nf;
  });

  const stageRotateX = useSpring(rawRx, { stiffness: 90, damping: 18 });
  const stageRotateY = useSpring(rawRy, { stiffness: 90, damping: 18 });

  const simpleFadeOpacity = useTransform(progress, [0, 0.75], [1, 0]);

  const clipPosClass = preview
    ? "pointer-events-none relative z-20 h-full w-full overflow-clip"
    : active
      ? "pointer-events-none sticky top-0 z-20 h-[100dvh] w-full overflow-clip"
      : "pointer-events-none relative z-20 min-h-[100dvh] w-full overflow-clip";

  return (
    <div data-scroll3d-clip="true" className={clipPosClass}>
      <section
        ref={stageRef}
        aria-label={ariaLabel}
        onPointerMove={(e) => {
          if (!ready || isMobile || reduceMotion || !config.mouseTiltEnabled) return;
          const r = e.currentTarget.getBoundingClientRect();
          mouseX.set((e.clientX - r.left) / r.width - 0.5);
          mouseY.set((e.clientY - r.top) / r.height - 0.5);
        }}
        onPointerLeave={() => {
          mouseX.set(0);
          mouseY.set(0);
        }}
        className={`pointer-events-auto relative h-full w-full ${className ?? ""}`}
        style={
          active
            ? {
                perspective: `${config.perspective}px`,
                perspectiveOrigin: "50% 50%",
              }
            : undefined
        }
      >
        <motion.div
          data-scroll3d-stage-inner="true"
          className="relative grid h-full w-full place-items-center"
          style={
            active
              ? {
                  transformStyle: "preserve-3d",
                  transformOrigin: "50% 50%",
                  rotateX: stageRotateX,
                  rotateY: stageRotateY,
                }
              : reduceMotion
                ? { opacity: simpleFadeOpacity, transformOrigin: "50% 50%" }
                : { transformOrigin: "50% 50%" }
          }
        >
          {children}
        </motion.div>
        {overlay}
      </section>
    </div>
  );
}

/**
 * Single centred 3D camera container anchored at the viewport centre (50% 50%).
 * Moves all child layers toward the viewer symmetrically from 0 to +900px between 0.15 and 0.7.
 */
export function Scroll3DCamera({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const { config, active, zScale, progress } = useScroll3D();
  // Strictly keep camera + layer z below perspective headroom so elements never invert/blow up behind camera
  const maxSafeDepth = Math.max(360, config.perspective - 340);
  const baseDepth = Math.min(maxSafeDepth, Math.max(360, config.depth) * zScale);

  // 0..0.15 rest; 0.15..0.70 camera flies forward toward viewer (eased so <0.6 stays unclipped)
  const z = useTransform(
    progress,
    [0, 0.15, 0.4, 0.6, 0.7, 0.85],
    [
      0,
      0,
      baseDepth * 0.3,
      baseDepth * 0.72,
      baseDepth,
      Math.min(config.perspective - 220, baseDepth * 1.12),
    ],
  );

  if (!active) {
    return (
      <div
        data-scroll3d-camera="true"
        className={`absolute inset-0 grid place-items-center ${className ?? ""}`}
        style={{ transformOrigin: "50% 50%" }}
      >
        {children}
      </div>
    );
  }

  return (
    <motion.div
      data-scroll3d-camera="true"
      className={`absolute inset-0 grid place-items-center ${className ?? ""}`}
      style={{
        z,
        transformStyle: "preserve-3d",
        transformOrigin: "50% 50%",
      }}
    >
      {children}
    </motion.div>
  );
}

export function Scroll3DLayer({
  layer,
  className,
  children,
  style: extraStyle,
  fadeOnLeaf = layer !== "words",
}: {
  layer: keyof Omit<Scroll3DConfig["layers"], "nextSection">;
  className?: string;
  children: ReactNode;
  style?: CSSProperties;
  fadeOnLeaf?: boolean;
}) {
  const { config, active, zScale, blurEnabled, progress, stageFade } = useScroll3D();
  const cfg = config.layers[layer];

  // Keep relative layer offsets modest inside the moving camera group so parallax reads naturally
  const z = useTransform(
    progress,
    [0, 0.15, 0.7, 0.85],
    [cfg.zStart * zScale, cfg.zStart * zScale, cfg.zEnd * zScale, (cfg.zEnd + 140) * zScale],
  );

  // Logo: gradual 1 -> 1.45 through 0.70, then 2.25x CSS scale
  const isLogo = layer === "logo";
  const safeLogoScaleEnd = Math.min(2.4, cfg.scaleEnd ?? 2.25);
  const logoScale = useTransform(progress, [0, 0.15, 0.7, 0.85], [1, 1, 1.45, safeLogoScaleEnd]);
  const otherScale = useTransform(
    progress,
    [0, 0.15, 0.7, 0.85],
    [1, 1, cfg.scaleEnd ?? 1.25, (cfg.scaleEnd ?? 1.25) * 1.12],
  );
  const scale = isLogo ? logoScale : otherScale;

  const safeFadeStart =
    layer === "logo" || layer === "glow"
      ? Math.max(0.66, cfg.fadeStart)
      : layer === "words"
        ? 0.08
        : Math.max(0.56, cfg.fadeStart);
  const safeFadeEnd = layer === "words" ? 0.24 : Math.max(safeFadeStart + 0.12, cfg.fadeEnd);
  const layerOpacity = useTransform(
    progress,
    [0, safeFadeStart, safeFadeEnd],
    [1, 1, Math.max(0, 1 - config.fadeAmount)],
  );
  const combinedOpacity = useTransform([layerOpacity, stageFade], ([lo, sf]) => {
    const a = typeof lo === "number" ? lo : 1;
    const b = typeof sf === "number" ? sf : 1;
    return a * b;
  });

  // Desktop-only blur strictly in pass-through phase (after 0.68), applied to leaf only
  const layerBlurMax = blurEnabled
    ? Math.min(6, cfg.blurMax ?? config.blurAmount, config.blurAmount)
    : 0;
  const blurStart = Math.max(0.68, safeFadeStart);
  const blurEnd = Math.max(blurStart + 0.06, safeFadeEnd);
  const blurPx = useTransform(progress, [0, blurStart, blurEnd], [0, 0, layerBlurMax]);
  const filter = useMotionTemplate`blur(${blurPx}px)`;

  if (!active) {
    return (
      <div
        className={className}
        style={{
          ...extraStyle,
          transformOrigin: "50% 50%",
        }}
      >
        {children}
      </div>
    );
  }

  return (
    <motion.div
      data-scroll3d-layer={layer}
      className={className}
      style={{
        ...(extraStyle as MotionStyle | undefined),
        z,
        scale,
        transformOrigin: "50% 50%",
        transformStyle: "preserve-3d",
      }}
    >
      {fadeOnLeaf ? (
        <motion.div
          data-scroll3d-leaf={layer}
          className="relative h-full w-full"
          style={{
            opacity: combinedOpacity,
            ...(layerBlurMax > 0 ? { filter } : {}),
          }}
        >
          {children}
        </motion.div>
      ) : (
        children
      )}
    </motion.div>
  );
}

export function Scroll3DWord({
  index,
  totalWords,
  className,
  children,
}: {
  index: number;
  totalWords: number;
  className?: string;
  children: ReactNode;
}) {
  const { config, active, inView, zScale, blurEnabled, progress } = useScroll3D();
  const cfg = config.layers.words;

  const staggerStart = Math.min(0.42, index * config.wordStagger);
  const windowLen = totalWords > 1 ? 0.45 : 0.55;
  const staggerEnd = Math.min(0.85, staggerStart + windowLen);
  const fadeStart = Math.max(0.62, staggerStart + (staggerEnd - staggerStart) * 0.65);

  const z = useTransform(
    progress,
    [staggerStart, staggerEnd],
    [cfg.zStart * zScale, cfg.zEnd * zScale],
  );
  const scale = useTransform(progress, [staggerStart, staggerEnd], [1, cfg.scaleEnd ?? 1.25]);
  const opacity = useTransform(progress, [0, fadeStart, staggerEnd], [1, 1, 0]);

  const blurMax = blurEnabled ? Math.min(6, cfg.blurMax ?? config.blurAmount) : 0;
  const blurPx = useTransform(
    progress,
    [0, Math.max(0.68, fadeStart), staggerEnd],
    [0, 0, blurMax],
  );
  const filter = useMotionTemplate`blur(${blurPx}px)`;

  if (!active) {
    return <span className={className}>{children}</span>;
  }

  return (
    <motion.span
      className={className}
      style={{
        display: "inline-block",
        z,
        scale,
        opacity,
        transformOrigin: "50% 50%",
        transformStyle: "preserve-3d",
        ...(blurMax > 0 ? { filter } : {}),
        willChange: inView ? "transform, opacity" : "auto",
      }}
    >
      {children}
    </motion.span>
  );
}

export function Scroll3DEmerge({
  children,
  className,
  preview = false,
}: {
  children: ReactNode;
  className?: string;
  preview?: boolean;
}) {
  const { active, reduceMotion, inView, progress, rawScrollProgress, maxScrollPx, emergeRef } =
    useScroll3D();
  const alignRef = useRef<HTMLDivElement | null>(null);
  const revealRef = useRef<HTMLDivElement | null>(null);

  // Progress 0..0.5 invisible behind logo; 0.55..1.0 opens from center behind logo (50% 50dvh)
  // Fallback from clip-path / nested 3D perspective to pure GPU-composited scale + opacity for smooth FPS
  const scale = useTransform(progress, [0.55, 0.99], [0.5, 1]);
  const opacity = useTransform(progress, [0, 0.5, 0.55, 0.96], [0, 0, 0.02, 1]);

  // Keep About's first 100dvh pinned directly behind the sticky Hero stage (top = 0) during 0.5..1.0,
  // resetting cleanly to transform: none at progress 1.0 so unpinning has zero jump
  useEffect(() => {
    if (!active || preview) return;
    const syncAlign = () => {
      const el = alignRef.current;
      if (!el) return;
      const rawP = rawScrollProgress.get();
      if (rawP > 0.5 && rawP < 0.999) {
        const offset = -(1 - rawP) * maxScrollPx.get();
        el.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
      } else {
        el.style.transform = "none";
      }
    };
    syncAlign();
    const u1 = rawScrollProgress.on("change", syncAlign);
    const u2 = maxScrollPx.on("change", syncAlign);
    return () => {
      u1();
      u2();
    };
  }, [active, preview, rawScrollProgress, maxScrollPx]);

  // Reset About wrapper transform to "none" once progress settles at 1.0
  const wasResetRef = useRef(false);
  useMotionValueEvent(progress, "change", (latest) => {
    const rev = revealRef.current;
    if (!rev || !active) return;
    const shouldReset = latest >= 0.995;
    if (shouldReset && !wasResetRef.current) {
      wasResetRef.current = true;
      rev.style.transform = "none";
    } else if (!shouldReset && wasResetRef.current) {
      wasResetRef.current = false;
    }
  });

  if (reduceMotion) {
    return (
      <motion.div
        className={`relative bg-background ${className ?? ""}`}
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.45 }}
      >
        {children}
      </motion.div>
    );
  }

  if (!active) {
    return <div className={className}>{children}</div>;
  }

  const revealStyle: Record<string, unknown> = {
    scale,
    opacity,
    clipPath: "none",
    transformOrigin: "50% 50dvh",
    willChange: inView ? "transform, opacity" : "auto",
  };

  return (
    <div
      ref={emergeRef}
      data-scroll3d-emerge="true"
      className={
        preview
          ? `pointer-events-none absolute inset-0 z-10 flex items-center justify-center ${className ?? ""}`
          : `relative z-10 -mt-[100dvh] ${className ?? ""}`
      }
      style={{
        visibility: progress.get() <= 0.5 ? "hidden" : "visible",
        pointerEvents: progress.get() >= 0.98 ? "auto" : "none",
      }}
    >
      <div ref={alignRef}>
        <motion.div ref={revealRef} className="bg-background" style={revealStyle}>
          {children}
        </motion.div>
      </div>
    </div>
  );
}
