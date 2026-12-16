import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { supabase } from "@/lib/supabase";
import { accentText } from "./shared";
import { useScroll3D } from "./Scroll3D";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const DEFAULT_MARQUEE = ["Create", "Build", "Design", "Code", "Perform", "Repeat"];
const ACCENT_CYCLE = ["cyan", "pink", "yellow"] as const;
const CROSSFADE_MS = 150;
const MARQUEE_DURATION_SEC = 28;

interface SpiralCharToken {
  key: string;
  char: string;
  className: string;
  /** Advance width weighting factor relative to base glyph font size. */
  relAdvance: number;
  /** Extra horizontal gap following word separators. */
  trailingGapFactor: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function modPositive(n: number, m: number): number {
  if (m <= 0) return 0;
  return ((n % m) + m) % m;
}

function modSigned(n: number, m: number): number {
  if (m <= 0) return 0;
  const v = modPositive(n, m);
  return v > m / 2 ? v - m : v;
}

function estimateCharAdvance(ch: string): number {
  if (ch === "\u00A0" || ch === " ") return 0.42;
  if (ch === "I" || ch === "1") return 0.48;
  if (ch === "W" || ch === "M") return 1.08;
  if (ch === "✦") return 0.92;
  return 0.84;
}

function buildMarqueeTokens(words: string[]): SpiralCharToken[] {
  const tokens: SpiralCharToken[] = [];
  words.forEach((word, wordIdx) => {
    const colorClass =
      wordIdx % 2 === 1
        ? "text-outline"
        : (accentText[ACCENT_CYCLE[wordIdx % 3] ?? "cyan"] ?? "text-cyan");
    const upper = word.trim().toUpperCase();
    for (const ch of Array.from(upper)) {
      const displayCh = ch === " " ? "\u00A0" : ch;
      tokens.push({
        key: `w${wordIdx}-${tokens.length}`,
        char: displayCh,
        className: colorClass,
        relAdvance: estimateCharAdvance(displayCh),
        trailingGapFactor: 0,
      });
    }
    tokens.push({
      key: `sep-sp1-${wordIdx}-${tokens.length}`,
      char: "\u00A0",
      className: colorClass,
      relAdvance: 0.42,
      trailingGapFactor: 0,
    });
    tokens.push({
      key: `sep-star-${wordIdx}-${tokens.length}`,
      char: "✦",
      className: colorClass,
      relAdvance: 0.92,
      trailingGapFactor: 1,
    });
  });
  return tokens;
}

interface HeroMarqueeContextValue {
  words: string[];
  flatOuterRef: React.MutableRefObject<HTMLDivElement | null>;
  flatTrackRef: React.MutableRefObject<HTMLDivElement | null>;
  cycleRef: React.MutableRefObject<HTMLDivElement | null>;
  measuredCycleWidth: number;
  setMeasuredCycleWidth: (w: number) => void;
  barHeightRef: React.MutableRefObject<number>;
}

const HeroMarqueeContext = createContext<HeroMarqueeContextValue | null>(null);

export function HeroMarqueeProvider({ children }: { children: ReactNode }) {
  const [words, setWords] = useState<string[]>(DEFAULT_MARQUEE);
  const [measuredCycleWidth, setMeasuredCycleWidth] = useState(0);
  const flatOuterRef = useRef<HTMLDivElement | null>(null);
  const flatTrackRef = useRef<HTMLDivElement | null>(null);
  const cycleRef = useRef<HTMLDivElement | null>(null);
  const barHeightRef = useRef<number>(60);

  useEffect(() => {
    let alive = true;
    supabase
      .from("marquee_words")
      .select("word, sort_order")
      .order("sort_order", { ascending: true })
      .then(
        ({ data, error }) => {
          if (alive && !error && data && data.length > 0) {
            setWords(data.map((r) => r.word));
          }
        },
        () => {},
      );
    return () => {
      alive = false;
    };
  }, []);

  const value = useMemo<HeroMarqueeContextValue>(
    () => ({
      words,
      flatOuterRef,
      flatTrackRef,
      cycleRef,
      measuredCycleWidth,
      setMeasuredCycleWidth,
      barHeightRef,
    }),
    [words, measuredCycleWidth],
  );

  return <HeroMarqueeContext.Provider value={value}>{children}</HeroMarqueeContext.Provider>;
}

function useHeroMarqueeState() {
  const ctx = useContext(HeroMarqueeContext);
  const [fallbackWords, setFallbackWords] = useState<string[]>(DEFAULT_MARQUEE);
  const [fallbackWidth, setFallbackWidth] = useState(0);
  const flatOuterRef = useRef<HTMLDivElement | null>(null);
  const flatTrackRef = useRef<HTMLDivElement | null>(null);
  const cycleRef = useRef<HTMLDivElement | null>(null);
  const barHeightRef = useRef<number>(60);

  useEffect(() => {
    if (ctx) return;
    let alive = true;
    supabase
      .from("marquee_words")
      .select("word, sort_order")
      .order("sort_order", { ascending: true })
      .then(
        ({ data, error }) => {
          if (alive && !error && data && data.length > 0) {
            setFallbackWords(data.map((r) => r.word));
          }
        },
        () => {},
      );
    return () => {
      alive = false;
    };
  }, [ctx]);

  return (
    ctx ?? {
      words: fallbackWords,
      flatOuterRef,
      flatTrackRef,
      cycleRef,
      measuredCycleWidth: fallbackWidth,
      setMeasuredCycleWidth: setFallbackWidth,
      barHeightRef,
    }
  );
}

/**
 * Original flat CSS horizontal marquee pinned cleanly inside the hero bottom safe-area.
 * Lives outside any `preserve-3d` parent so `overflow-hidden` never flattens 3D depth.
 */
export function SpiralMarqueeFlat({
  className,
  style,
}: {
  className?: string | undefined;
  style?: CSSProperties | undefined;
}) {
  const { words, flatOuterRef, flatTrackRef, cycleRef, setMeasuredCycleWidth, barHeightRef } =
    useHeroMarqueeState();

  useEffect(() => {
    const measure = () => {
      if (cycleRef.current) {
        const w = cycleRef.current.getBoundingClientRect().width;
        if (w > 100) setMeasuredCycleWidth(w);
      }
      if (flatOuterRef.current) {
        const h = flatOuterRef.current.getBoundingClientRect().height;
        if (h > 20) barHeightRef.current = h;
      }
    };
    measure();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(measure, () => {});
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [words, cycleRef, flatOuterRef, setMeasuredCycleWidth, barHeightRef]);

  const renderCycle = (refProp?: React.RefObject<HTMLDivElement | null>) => (
    <div
      ref={refProp}
      className="flex shrink-0 items-center gap-8 pr-8 font-display text-xl font-black uppercase sm:gap-10 sm:pr-10 sm:text-3xl md:text-4xl"
    >
      {words.map((w, i) => (
        <span
          key={i}
          className={
            i % 2 ? "text-outline" : (accentText[ACCENT_CYCLE[i % 3] ?? "cyan"] ?? "text-cyan")
          }
        >
          {w} ✦
        </span>
      ))}
    </div>
  );

  return (
    <div
      ref={flatOuterRef}
      data-spiral-flat="true"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 overflow-hidden border-y border-white/10 bg-charcoal/90 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:pt-3.5 sm:pb-[max(0.875rem,env(safe-area-inset-bottom,0px))] ${className ?? ""}`}
      style={{ opacity: 1, ...style }}
    >
      <div ref={flatTrackRef} className="animate-marquee flex w-max">
        {renderCycle(cycleRef)}
        {renderCycle()}
      </div>
    </div>
  );
}

/**
 * Scroll-driven 3D cylindrical/spiral marquee belt living inside the hero's shared
 * `preserve-3d` camera space. Zero flattening CSS properties on container or ancestors;
 * zero `will-change: transform` on tiles; crossfades cleanly over 150ms when scrolling >= 0.02.
 */
export function SpiralMarquee({
  className,
  style,
}: {
  className?: string | undefined;
  style?: CSSProperties | undefined;
}) {
  const { config, active, isMobile, reduceMotion, inView, zScale, trackEl, stageFade } =
    useScroll3D();
  const { words, flatOuterRef, flatTrackRef, measuredCycleWidth, barHeightRef } =
    useHeroMarqueeState();
  const [viewport, setViewport] = useState({ vw: 1280, vh: 800 });

  const containerRef = useRef<HTMLDivElement>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const scrollProgressRef = useRef(0);
  const stageFadeRef = useRef(1);

  // 150ms crossfade state (0 = flat bar active, 1 = 3D belt active)
  const blendRef = useRef(0);
  const wantBeltRef = useRef(false);
  const driftPxRef = useRef(0);
  const handoffRelXRef = useRef<number[] | null>(null);
  const lastFrameTimeRef = useRef(0);
  const tweenRafRef = useRef(0);
  const driftRafRef = useRef(0);
  const ensureDriftTickRef = useRef<() => void>(() => {});

  useEffect(() => {
    const sync = () => setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  useEffect(() => {
    stageFadeRef.current = stageFade.get();
    return stageFade.on("change", (v) => {
      stageFadeRef.current = typeof v === "number" ? v : 1;
    });
  }, [stageFade]);

  // If fewer than 8 DB words exist, repeat once so belt wraps > viewport width seamlessly
  const beltWords = useMemo(() => (words.length < 8 ? [...words, ...words] : words), [words]);
  const tokens = useMemo(() => buildMarqueeTokens(beltWords), [beltWords]);

  // Precompute normalized X coordinates across one belt cycle matching flat marquee proportions
  const layout = useMemo(() => {
    const fontSize = isMobile ? 20 : viewport.vw >= 768 ? 36 : 30;
    const gapPx = isMobile ? 32 : 40;
    let cursor = 0;
    const rawOffsets: number[] = [];

    let canvasCtx: CanvasRenderingContext2D | null = null;
    if (
      typeof document !== "undefined" &&
      typeof navigator !== "undefined" &&
      !/jsdom/i.test(navigator.userAgent)
    ) {
      try {
        const c = document.createElement("canvas");
        canvasCtx = c.getContext("2d");
        if (canvasCtx) {
          canvasCtx.font = `900 ${fontSize}px Unbounded, system-ui, sans-serif`;
        }
      } catch {
        canvasCtx = null;
      }
    }

    for (const tok of tokens) {
      let w = tok.relAdvance * fontSize;
      if (canvasCtx) {
        const measured = canvasCtx.measureText(tok.char).width;
        if (measured > 1) w = measured * 1.04;
      }
      rawOffsets.push(cursor + w / 2);
      cursor += w + tok.trailingGapFactor * gapPx;
    }

    const totalRaw = Math.max(1, cursor);
    const targetCycle =
      measuredCycleWidth > 200
        ? words.length < 8
          ? measuredCycleWidth * 2
          : measuredCycleWidth
        : totalRaw;
    const scaleFactor = clamp(targetCycle / totalRaw, 0.96, 1.08);
    const effectiveCycle = totalRaw * scaleFactor;

    const xOffsets = rawOffsets.map((x) => x * scaleFactor);
    return {
      xOffsets,
      cycleSpanPx: effectiveCycle,
      singleLoopPx: words.length < 8 ? effectiveCycle / 2 : effectiveCycle,
    };
  }, [tokens, words.length, isMobile, viewport.vw, measuredCycleWidth]);

  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const sampleFlatMarqueeOffset = useCallback(() => {
    const track = flatTrackRef.current;
    if (!track) return driftPxRef.current;
    try {
      const tf = window.getComputedStyle(track).transform;
      if (tf && tf !== "none") {
        const m = new DOMMatrix(tf);
        return Math.max(0, -m.m41);
      }
    } catch {
      // Ignore DOMMatrix errors in jsdom
    }
    return driftPxRef.current;
  }, [flatTrackRef]);

  const applySpiralFrame = useCallback(
    (rawProgress: number) => {
      const { xOffsets, cycleSpanPx } = layoutRef.current;
      const n = tokens.length;
      if (n === 0) return;

      const { vw, vh } = viewport;
      const blend = blendRef.current;
      const flatBar = flatOuterRef.current;
      if (flatBar) {
        flatBar.style.opacity = (1 - blend).toFixed(3);
      }

      // When fully back at flat rest, hide all 3D tiles cleanly without touching any parent opacity
      if (blend <= 0.002) {
        for (let i = 0; i < n; i += 1) {
          const el = charRefs.current[i];
          if (!el) continue;
          if (el.style.opacity !== "0") {
            el.style.opacity = "0";
            el.style.visibility = "hidden";
          }
        }
        return;
      }

      const s = clamp((rawProgress - 0.02) / 0.72, 0, 1);

      // 1) Vertical lift from exact flat marquee Y center up toward hero center
      const lift = smoothstep(0.0, 0.36, s);
      // 2) Smooth curve into 3D spiral cylinder orbiting central logo
      const curl = smoothstep(0.02, 0.44, s);
      // 3) Tighten radius through middle, then widen X/Y & fade cleanly by 0.58 before camera focal plane
      const tighten = smoothstep(0.2, 0.45, s);
      const expandOut = smoothstep(0.4, 0.58, rawProgress);
      const orbitDeg = s * (isMobile ? 360 : 440);

      // Mirror Scroll3DLayer("logo") z offset so belt ALWAYS wraps centered on logo's live Z plane
      const logoCfg = config.layers.logo;
      let logoZ = logoCfg.zStart * zScale;
      if (rawProgress <= 0.15) {
        logoZ = logoCfg.zStart * zScale;
      } else if (rawProgress <= 0.7) {
        const t = (rawProgress - 0.15) / 0.55;
        logoZ = lerp(logoCfg.zStart * zScale, logoCfg.zEnd * zScale, t);
      } else {
        const t = clamp((rawProgress - 0.7) / 0.15, 0, 1);
        logoZ = lerp(logoCfg.zEnd * zScale, (logoCfg.zEnd + 140) * zScale, t);
      }

      const globalFade = 1 - smoothstep(0.42, 0.58, rawProgress);
      const barCenterFromBottom = (barHeightRef.current || (isMobile ? 50 : 60)) * 0.5;
      const bottomY = vh * 0.5 - barCenterFromBottom;

      // Keep Z strictly bounded behind camera near-plane so glyphs never blow up >2x
      const rStart = isMobile
        ? clamp(vw * 0.37, 130, 152)
        : clamp(Math.min(vw * 0.29, 340), 250, 340);
      const rMid = isMobile
        ? clamp(vw * 0.31, 108, 126)
        : clamp(Math.min(vw * 0.25, 290), 220, 290);
      const baseR = lerp(rStart, rMid, tighten);
      const spiralRadiusXY = baseR * (1 + 0.38 * expandOut);
      const spiralRadiusZ = baseR * (1 - 0.28 * expandOut);

      const pitchStart = isMobile ? vh * 0.32 : vh * 0.44;
      const pitchEnd = isMobile ? vh * 0.22 : vh * 0.34;
      const helixPitch = lerp(pitchStart, pitchEnd, tighten) * (1 + expandOut * 0.35);
      const totalSweepDeg = n > 75 ? 660 : 380;

      // Capture stable per-tile unwrapped positions on scroll entry so curling never jumps seams
      let relXs = handoffRelXRef.current;
      if (!relXs || relXs.length !== n) {
        const drift = driftPxRef.current;
        relXs = xOffsets.map((ox) => modSigned(ox - drift, cycleSpanPx));
        handoffRelXRef.current = relXs;
      }

      const stageFadeVal = stageFadeRef.current;
      const baseGlyphScale = isMobile ? 0.78 : 0.88;
      const degToRad = Math.PI / 180;
      const edgeCullHalfW = vw * 0.54;
      const curlSmall = curl < 0.05;

      for (let i = 0; i < n; i += 1) {
        const el = charRefs.current[i];
        if (!el) continue;

        const baseRelX = relXs[i] ?? 0;
        if (curlSmall && Math.abs(baseRelX) > edgeCullHalfW) {
          if (el.style.visibility !== "hidden") {
            el.style.opacity = "0";
            el.style.visibility = "hidden";
          }
          continue;
        }

        const u = clamp(baseRelX / Math.max(1, cycleSpanPx), -0.5, 0.5);

        const spiralAngleDeg = u * totalSweepDeg + orbitDeg;
        const rad = spiralAngleDeg * degToRad;
        const sinR = Math.sin(rad);
        const cosR = Math.cos(rad);

        const spiralX = sinR * spiralRadiusXY;
        const spiralZ = logoZ + cosR * spiralRadiusZ;
        const spiralY = u * helixPitch + Math.sin(rad * 0.5) * (isMobile ? 10 : 16);

        const x = lerp(baseRelX, spiralX, curl);
        const y = lerp(bottomY, spiralY, lift);
        const z = lerp(logoZ, spiralZ, curl);

        // Evaluate actual world rotation facing so back-arc flips cleanly at edge-on silhouette without mid-curl twist
        const baseRotY = lerp(0, spiralAngleDeg, curl);
        const visualFacing = Math.cos(baseRotY * degToRad);
        const isBack = curl > 0.22 && visualFacing < 0;
        const rotY = baseRotY + (isBack ? 180 : 0);
        const rotX = lerp(0, -8, curl);
        const rotZ = lerp(0, -4 + 2 * tighten, curl);

        const depthScale = 0.84 + 0.2 * ((cosR + 1) / 2);
        const charScale = lerp(1, baseGlyphScale * depthScale, curl);

        const edgeFade = lerp(
          1 - smoothstep(vw * 0.44, vw * 0.53, Math.abs(baseRelX)),
          1,
          smoothstep(0.02, 0.2, curl),
        );
        const frontFade = 0.28 + 0.72 * clamp((cosR + 0.25) / 0.95, 0, 1);
        const opacity = lerp(edgeFade, frontFade, curl) * globalFade * blend * stageFadeVal;

        if (opacity <= 0.002) {
          if (el.style.visibility !== "hidden") {
            el.style.opacity = "0";
            el.style.visibility = "hidden";
          }
          continue;
        }

        if (el.style.visibility !== "visible") {
          el.style.visibility = "visible";
        }
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg) scale(${charScale.toFixed(2)}) translate(-50%, -50%)`;
        el.style.opacity = opacity.toFixed(2);
      }
    },
    [tokens.length, viewport, isMobile, config.layers.logo, zScale, flatOuterRef, barHeightRef],
  );

  // Drive smooth 150ms crossfade & matched handoff drift speed
  const startCrossfade = useCallback(
    (target: 0 | 1) => {
      cancelAnimationFrame(tweenRafRef.current);
      const startBlend = blendRef.current;
      if (Math.abs(startBlend - target) < 0.005) {
        blendRef.current = target;
        if (target === 0) handoffRelXRef.current = null;
        applySpiralFrame(scrollProgressRef.current);
        return;
      }

      if (target === 1 && startBlend <= 0.01) {
        const sampled = sampleFlatMarqueeOffset();
        driftPxRef.current = sampled;
        handoffRelXRef.current = null;
      }

      if (target === 1) {
        ensureDriftTickRef.current();
      }

      const startAt = performance.now();
      const step = (now: number) => {
        const t = clamp((now - startAt) / CROSSFADE_MS, 0, 1);
        blendRef.current = lerp(startBlend, target, t);
        applySpiralFrame(scrollProgressRef.current);
        if (t < 1) {
          tweenRafRef.current = requestAnimationFrame(step);
        } else {
          blendRef.current = target;
          if (target === 0) {
            handoffRelXRef.current = null;
          }
          applySpiralFrame(scrollProgressRef.current);
        }
      };
      tweenRafRef.current = requestAnimationFrame(step);
    },
    [applySpiralFrame, sampleFlatMarqueeOffset],
  );

  // Only tick horizontal drift during bottom handoff (stops cleanly once curled or back at rest)
  useEffect(() => {
    if (!active || reduceMotion || !inView) {
      cancelAnimationFrame(driftRafRef.current);
      driftRafRef.current = 0;
      return;
    }

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - lastFrameTimeRef.current) / 1000));
      lastFrameTimeRef.current = now;

      const rawP = scrollProgressRef.current;
      const s = clamp((rawP - 0.02) / 0.72, 0, 1);
      const curl = smoothstep(0.02, 0.44, s);

      if (!wantBeltRef.current || curl >= 0.25) {
        driftRafRef.current = 0;
        return;
      }

      if (handoffRelXRef.current) {
        const { singleLoopPx, cycleSpanPx } = layoutRef.current;
        const speedPxPerSec = singleLoopPx / MARQUEE_DURATION_SEC;
        const delta = speedPxPerSec * dt * (1 - curl * 4);
        if (Math.abs(delta) > 0.01) {
          handoffRelXRef.current = handoffRelXRef.current.map((rx) =>
            modSigned(rx - delta, cycleSpanPx),
          );
          applySpiralFrame(rawP);
        }
      }
      driftRafRef.current = requestAnimationFrame(tick);
    };

    ensureDriftTickRef.current = () => {
      if (driftRafRef.current !== 0) return;
      lastFrameTimeRef.current = performance.now();
      driftRafRef.current = requestAnimationFrame(tick);
    };

    if (wantBeltRef.current) {
      ensureDriftTickRef.current();
    }

    return () => {
      cancelAnimationFrame(driftRafRef.current);
      driftRafRef.current = 0;
    };
  }, [active, reduceMotion, inView, applySpiralFrame]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(tweenRafRef.current);
      cancelAnimationFrame(driftRafRef.current);
    };
  }, []);

  // GSAP ScrollTrigger scroll-controlled progression (down progresses, up returns to flat bar)
  useEffect(() => {
    if (!active || reduceMotion || !trackEl) {
      blendRef.current = 0;
      wantBeltRef.current = false;
      applySpiralFrame(0);
      return;
    }

    const syncProgress = (p: number) => {
      scrollProgressRef.current = p;
      const shouldShowBelt = p >= 0.02;
      if (shouldShowBelt !== wantBeltRef.current) {
        wantBeltRef.current = shouldShowBelt;
        startCrossfade(shouldShowBelt ? 1 : 0);
      } else {
        applySpiralFrame(p);
      }
    };

    const ctx = gsap.context(() => {
      const st = ScrollTrigger.create({
        trigger: trackEl,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.04,
        onUpdate: (self) => syncProgress(self.progress),
      });
      syncProgress(st.progress);

      return () => {
        st.kill();
      };
    }, containerRef);

    return () => {
      ctx.revert();
    };
  }, [active, reduceMotion, trackEl, viewport, tokens, applySpiralFrame, startCrossfade]);

  if (reduceMotion || !active) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      data-spiral-marquee="true"
      aria-hidden="true"
      className={`pointer-events-none relative grid place-items-center select-none ${className ?? ""}`}
      style={{
        transformStyle: "preserve-3d",
        transformOrigin: "50% 50%",
        ...style,
      }}
    >
      <div
        className="relative grid place-items-center"
        style={{
          transformStyle: "preserve-3d",
          transformOrigin: "50% 50%",
        }}
      >
        {tokens.map((tok, idx) => (
          <span
            key={tok.key}
            ref={(el) => {
              charRefs.current[idx] = el;
            }}
            data-spiral-char="true"
            className={`absolute left-1/2 top-1/2 whitespace-nowrap font-display text-xl font-black uppercase leading-none sm:text-3xl md:text-4xl ${tok.className}`}
            style={{
              opacity: 0,
              visibility: "hidden",
              transform: "translate(-50%, -50%)",
              transformStyle: "preserve-3d",
              transformOrigin: "50% 50%",
            }}
          >
            {tok.char}
          </span>
        ))}
      </div>
    </div>
  );
}
