import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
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
    intensity: 85,
    depth: 800,
    perspective: 1200,
    wordStagger: 0.055,
    rotationAmount: 10,
    fadeAmount: 1,
    blurAmount: 6,
    logoZEnd: 460,
    logoScaleEnd: 1.35,
    wordsZEnd: 720,
    wordsScaleEnd: 1.18,
    sparklesZEnd: 960,
  },
  "zoom-in": {
    intensity: 80,
    depth: 760,
    perspective: 1100,
    wordStagger: 0.025,
    rotationAmount: 2,
    fadeAmount: 1,
    blurAmount: 4,
    logoZEnd: 520,
    logoScaleEnd: 1.55,
    wordsZEnd: 640,
    wordsScaleEnd: 1.32,
    sparklesZEnd: 820,
  },
  tunnel: {
    intensity: 100,
    depth: 1040,
    perspective: 950,
    wordStagger: 0.065,
    rotationAmount: 14,
    fadeAmount: 1,
    blurAmount: 8,
    logoZEnd: 580,
    logoScaleEnd: 1.45,
    wordsZEnd: 880,
    wordsScaleEnd: 1.24,
    sparklesZEnd: 1120,
  },
  subtle: {
    intensity: 50,
    depth: 480,
    perspective: 1400,
    wordStagger: 0.035,
    rotationAmount: 4,
    fadeAmount: 0.85,
    blurAmount: 2,
    logoZEnd: 280,
    logoScaleEnd: 1.16,
    wordsZEnd: 420,
    wordsScaleEnd: 1.08,
    sparklesZEnd: 540,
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
  intensity: 85,
  depth: 800,
  perspective: 1200,
  scrollLengthVh: 250,
  wordStagger: 0.055,
  rotationAmount: 10,
  fadeAmount: 1,
  blurAmount: 6,
  mouseTiltEnabled: true,
  mouseTiltStrength: 3.5,
  mobileMode: "light",
  spring: {
    stiffness: 120,
    damping: 24,
    mass: 0.35,
  },
  layers: {
    glow: {
      zStart: -120,
      zEnd: 180,
      speed: 0.35,
      fadeStart: 0.35,
      fadeEnd: 0.88,
      scaleEnd: 1.25,
      blurMax: 0,
    },
    logo: {
      zStart: 0,
      zEnd: 460,
      speed: 0.88,
      fadeStart: 0.44,
      fadeEnd: 0.84,
      scaleEnd: 1.35,
      blurMax: 5,
    },
    words: {
      zStart: 0,
      zEnd: 720,
      speed: 1.0,
      fadeStart: 0.48,
      fadeEnd: 0.88,
      scaleEnd: 1.18,
      blurMax: 6,
    },
    sparkles: {
      zStart: 100,
      zEnd: 960,
      speed: 1.35,
      fadeStart: 0.22,
      fadeEnd: 0.66,
      scaleEnd: 2.1,
      blurMax: 4,
    },
    nextSection: {
      zStart: -600,
      zEnd: 0,
      scaleStart: 0.9,
      scaleEnd: 1,
      fadeStart: 0.56,
      fadeEnd: 0.95,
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
  mouseX: MotionValue<number>;
  mouseY: MotionValue<number>;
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
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  // Hand pointer control cleanly between sticky Hero stage and emerging About section
  useMotionValueEvent(rawProgress, "change", (latest) => {
    const handedOver = latest >= 0.78;
    if (stageRef.current) {
      stageRef.current.style.pointerEvents = handedOver ? "none" : "auto";
    }
    if (emergeRef.current) {
      emergeRef.current.style.pointerEvents = handedOver || !active ? "auto" : "none";
    }
  });

  useEffect(() => {
    if (stageRef.current) {
      stageRef.current.style.pointerEvents = "auto";
    }
    if (emergeRef.current) {
      emergeRef.current.style.pointerEvents = active ? "none" : "auto";
    }
  }, [active]);

  const zScale = useMemo(() => {
    if (!active) return 0;
    const mobileScale = isMobile && config.mobileMode === "light" ? 0.45 : 1;
    const intensityScale = Math.max(0, Math.min(100, config.intensity)) / 100;
    const depthScale = Math.max(100, config.depth) / 800;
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
      mouseX,
      mouseY,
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
      mouseX,
      mouseY,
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
      {/* Scroll-spy sentinel spans the pre-handover portion so scrolling back up re-activates #home */}
      {id && (
        <span
          id={id}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 w-px"
          style={{ height: active ? "145dvh" : "100%" }}
        />
      )}
      {children}
    </div>
  );
}

export function Scroll3DStage({
  className,
  children,
  ariaLabel,
  preview = false,
}: {
  className?: string;
  children: ReactNode;
  ariaLabel?: string;
  preview?: boolean;
}) {
  const {
    config,
    ready,
    active,
    isMobile,
    reduceMotion,
    inView,
    progress,
    mouseX,
    mouseY,
    stageRef,
  } = useScroll3D();

  const strength = active && !isMobile && config.mouseTiltEnabled ? config.mouseTiltStrength : 0;
  const clampedStrength = Math.max(0, Math.min(4, strength));

  const scrollTiltFade = useTransform(progress, [0, 0.22], [1, 0]);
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

  // Fade whole stage cleanly near end of fly-through so About emergence owns viewport
  const stageOpacity = useTransform(progress, [0.76, 0.92], [1, reduceMotion ? 1 : 0]);
  const simpleFadeOpacity = useTransform(progress, [0, 0.7], [1, 0]);

  const posClass = preview
    ? "relative h-full w-full overflow-clip"
    : active
      ? "sticky top-0 h-[100dvh] w-full overflow-clip"
      : "relative min-h-[100dvh] w-full overflow-clip";

  return (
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
      className={`${posClass} ${className ?? ""}`}
      style={
        active
          ? {
              perspective: `${config.perspective}px`,
              willChange: inView ? "transform, opacity" : "auto",
            }
          : undefined
      }
    >
      <motion.div
        className="relative flex h-full w-full flex-col justify-center"
        style={
          active
            ? {
                transformStyle: "preserve-3d",
                rotateX: stageRotateX,
                rotateY: stageRotateY,
                opacity: stageOpacity,
              }
            : reduceMotion
              ? { opacity: simpleFadeOpacity }
              : undefined
        }
      >
        {children}
      </motion.div>
    </section>
  );
}

export function Scroll3DLayer({
  layer,
  className,
  children,
  style: extraStyle,
}: {
  layer: keyof Omit<Scroll3DConfig["layers"], "nextSection">;
  className?: string;
  children: ReactNode;
  style?: CSSProperties;
}) {
  const { config, active, inView, zScale, blurEnabled, progress } = useScroll3D();
  const cfg = config.layers[layer];

  const startProg = layer === "glow" ? 0 : layer === "sparkles" ? 0 : 0.02;
  const endProg = Math.min(0.95, 0.85 / Math.max(0.25, cfg.speed));

  const z = useTransform(progress, [startProg, endProg], [cfg.zStart * zScale, cfg.zEnd * zScale]);
  const scale = useTransform(progress, [startProg, endProg], [1, cfg.scaleEnd ?? 1]);
  const opacity = useTransform(
    progress,
    [cfg.fadeStart, cfg.fadeEnd],
    [1, Math.max(0, 1 - config.fadeAmount)],
  );

  const layerBlurMax = blurEnabled
    ? Math.min(cfg.blurMax ?? config.blurAmount, config.blurAmount)
    : 0;
  const blurPx = useTransform(progress, [cfg.fadeStart, cfg.fadeEnd], [0, layerBlurMax]);
  const filter = useMotionTemplate`blur(${blurPx}px)`;

  if (!active) {
    return (
      <div className={className} style={extraStyle}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      className={className}
      style={{
        ...extraStyle,
        z,
        scale,
        opacity,
        transformStyle: "preserve-3d",
        filter: layerBlurMax > 0 ? filter : undefined,
        willChange: inView ? "transform, opacity" : "auto",
      }}
    >
      {children}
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
  const windowLen = totalWords > 1 ? 0.5 : 0.6;
  const staggerEnd = Math.min(0.92, staggerStart + windowLen);
  const fadeMid = staggerStart + (staggerEnd - staggerStart) * 0.56;

  const z = useTransform(
    progress,
    [staggerStart, staggerEnd],
    [cfg.zStart * zScale, cfg.zEnd * zScale],
  );
  const scale = useTransform(progress, [staggerStart, staggerEnd], [1, cfg.scaleEnd ?? 1.18]);
  const xDrift = (index % 2 === 0 ? -1 : 1) * 18 * Math.min(1, zScale);
  const x = useTransform(progress, [staggerStart, staggerEnd], [0, xDrift]);
  const opacity = useTransform(
    progress,
    [0, fadeMid, staggerEnd],
    [1, 1, Math.max(0, 1 - config.fadeAmount)],
  );

  const rotSignX = index % 2 === 0 ? 1 : -1;
  const rotSignY = (index % 3) - 1;
  const rotateX = useTransform(
    progress,
    [staggerStart, staggerEnd],
    [0, active ? rotSignX * config.rotationAmount * 0.6 : 0],
  );
  const rotateY = useTransform(
    progress,
    [staggerStart, staggerEnd],
    [0, active ? rotSignY * config.rotationAmount : 0],
  );

  const blurMax = blurEnabled ? Math.min(cfg.blurMax ?? config.blurAmount, config.blurAmount) : 0;
  const blurPx = useTransform(progress, [fadeMid, staggerEnd], [0, blurMax]);
  const filter = useMotionTemplate`blur(${blurPx}px)`;

  if (!active) {
    return <span className={className}>{children}</span>;
  }

  return (
    <motion.span
      className={className}
      style={{
        display: "inline-block",
        x,
        z,
        scale,
        opacity,
        rotateX,
        rotateY,
        transformStyle: "preserve-3d",
        filter: blurMax > 0 ? filter : undefined,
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
  const { config, active, zScale, inView, progress, emergeRef } = useScroll3D();
  const next = config.layers.nextSection;

  const z = useTransform(
    progress,
    [next.fadeStart, 0.98],
    [next.zStart * Math.min(1, zScale || 0.45), next.zEnd],
  );
  const scale = useTransform(progress, [next.fadeStart, 0.98], [next.scaleStart, next.scaleEnd]);
  const opacity = useTransform(progress, [next.fadeStart, next.fadeEnd], [0, 1]);

  if (!active) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={emergeRef}
      className={
        preview
          ? `pointer-events-none absolute inset-0 z-20 flex items-center justify-center ${className ?? ""}`
          : `relative z-20 -mt-[100dvh] ${className ?? ""}`
      }
      style={{ perspective: `${config.perspective}px` }}
    >
      <motion.div
        style={{
          z,
          scale,
          opacity,
          transformOrigin: "center top",
          transformStyle: "preserve-3d",
          willChange: inView ? "transform, opacity" : "auto",
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}
