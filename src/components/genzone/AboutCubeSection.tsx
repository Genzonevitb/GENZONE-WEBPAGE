import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useSiteConfig } from "@/lib/config-context";
import { SplitHeading } from "./shared";
import {
  accentForCubeSlot,
  CUBE_ACCENT_THEMES,
  DEFAULT_ABOUT_CUBE_FACES,
  DEFAULT_ABOUT_MAIN_HEADING,
  selectActiveCubeFaces,
  type AboutCubeFace,
} from "@/content/aboutCube";
import { AboutCubeModal } from "./AboutCubeModal";
import "./AboutCubeSection.css";

const IDLE_SPEED_DEG_SEC = -16; // 22.5s per full 360deg Y-axis turn
const HOVER_SPEED_DEG_SEC = -0.9; // Slows nearly to a stop on hover
const DRAG_THRESHOLD_PX = 6;
const DEG_PER_PX = 0.45;
const SNAP_DURATION_MS = 280;

interface SnapAnimation {
  startAngle: number;
  targetAngle: number;
  startTime: number | null;
  duration: number;
  onComplete?: (() => void) | undefined;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function shortestDeltaToSlot(currentAngle: number, targetSlot: number): number {
  // Slot k positioned at rotateY(k * 90deg) squares up when cube rotateY = -k * 90deg
  const desiredMod = (((-targetSlot * 90) % 360) + 360) % 360;
  const currentMod = ((currentAngle % 360) + 360) % 360;
  let delta = desiredMod - currentMod;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return delta;
}

function slotIndexForAngle(angleDeg: number): number {
  const k = Math.round(-angleDeg / 90);
  return ((k % 4) + 4) % 4;
}

function CubeFaceContent({
  face,
  contentRef,
}: {
  face: AboutCubeFace;
  contentRef?: ((el: HTMLDivElement | null) => void) | undefined;
}) {
  return (
    <div
      ref={contentRef}
      className="about-cube-face-inner relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-7"
    >
      {/* Subtle diagonal glass sheen */}
      <div className="about-cube-sheen pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Top expand icon */}
      <div className="relative z-10 flex justify-end">
        <span
          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/40 text-white/65 transition-colors group-hover:border-white/40 group-hover:text-white"
          aria-hidden="true"
        >
          <Maximize2 size={13} />
        </span>
      </div>

      {/* Heading + 4-line clamped info */}
      <div className="relative z-10 my-auto rounded-xl bg-black/45 px-3.5 py-3 sm:px-4 sm:py-3.5">
        <h3
          className="font-display text-lg font-black uppercase leading-[1.08] tracking-tight text-white sm:text-2xl"
          style={{ textShadow: "0 2px 16px rgba(0, 0, 0, 0.9)" }}
        >
          {face.title}
        </h3>
        <p
          className="mt-2.5 line-clamp-4 text-sm leading-relaxed text-white/90 sm:mt-3 sm:text-[15px]"
          style={{ textShadow: "0 1px 10px rgba(0, 0, 0, 0.9)" }}
        >
          {face.body}
        </p>
      </div>

      {/* Tap to enlarge cue */}
      <div className="relative z-10 flex items-center justify-end border-t border-white/10 pt-2.5 sm:pt-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/60">
          Tap to enlarge
        </span>
      </div>
    </div>
  );
}

export function AboutCubeSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const cubeStageRef = useRef<HTMLDivElement>(null);
  const prismRef = useRef<HTMLDivElement>(null);
  const faceRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const contentRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const gridBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const returnFocusElRef = useRef<HTMLElement | null>(null);
  const faceDomPrefix = useId();

  const siteConfig = useSiteConfig();
  const rawHeading = siteConfig["about_heading"];
  const mainHeading =
    typeof rawHeading === "string" && rawHeading.trim().length > 0
      ? rawHeading.trim()
      : DEFAULT_ABOUT_MAIN_HEADING;

  const [faces, setFaces] = useState<AboutCubeFace[]>(() =>
    selectActiveCubeFaces(DEFAULT_ABOUT_CUBE_FACES),
  );
  const [activeSlot, setActiveSlot] = useState(0);
  const [enlargedIndex, setEnlargedIndex] = useState<number | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  const angleRef = useRef(0);
  const velocityRef = useRef(IDLE_SPEED_DEG_SEC);
  const draggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const hoveredRef = useRef(false);
  const pausedForModalRef = useRef(false);
  const activeSlotRef = useRef(0);
  const targetSlotRef = useRef(0);
  const loopActiveRef = useRef(false);
  const snapAnimRef = useRef<SnapAnimation | null>(null);
  const suppressClickUntilRef = useRef(0);
  const pointerStateRef = useRef({
    pointerId: null as number | null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    downSlot: null as number | null,
  });

  // Load up to 4 visible faces from Supabase; fall back silently to built-in seed rows
  useEffect(() => {
    let mounted = true;

    async function loadFaces() {
      try {
        const { data, error } = await supabase
          .from("about_cube_faces")
          .select("id, sort_order, title, body, is_visible, created_at")
          .eq("is_visible", true)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true })
          .limit(4);

        if (!mounted) return;
        if (!error && data && data.length > 0) {
          setFaces(selectActiveCubeFaces(data as AboutCubeFace[]));
        }
      } catch {
        // Keep built-in seed content if Supabase fails
      }
    }

    loadFaces();
    return () => {
      mounted = false;
    };
  }, []);

  // Track prefers-reduced-motion dynamically
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Pause rAF when off-screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.04 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Pause rAF when browser tab is hidden
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibility = () => setTabVisible(!document.hidden);
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const cubeSlots = useMemo(
    () =>
      [0, 1, 2, 3].map((slot) => ({
        slot,
        faceIndex: slot % faces.length,
        face: faces[slot % faces.length]!,
        accent: accentForCubeSlot(slot),
      })),
    [faces],
  );

  const applyCubeTransforms = useCallback((angleDeg: number) => {
    const prism = prismRef.current;
    if (prism) {
      prism.style.transform = `rotateY(${angleDeg.toFixed(3)}deg)`;
    }

    for (let slot = 0; slot < 4; slot += 1) {
      const faceEl = faceRefs.current[slot];
      const contentEl = contentRefs.current[slot];
      const netRad = ((angleDeg + slot * 90) * Math.PI) / 180;
      const facing = Math.cos(netRad);

      if (faceEl) {
        // Glass shell dims to ~0.08..0.15 when facing away while preserving 3D border depth
        const glassOpacity =
          facing >= 0.45
            ? 1
            : facing >= 0
              ? 0.35 + (facing / 0.45) * 0.65
              : 0.08 + (facing + 1) * 0.07;
        faceEl.style.opacity = glassOpacity.toFixed(3);
        faceEl.style.pointerEvents = facing >= 0.25 ? "auto" : "none";
      }

      if (contentEl) {
        // Hide inner text completely on non-front faces so no mirrored/sideways text shows through
        const textOpacity = facing <= 0.22 ? 0 : Math.min(1, (facing - 0.22) / 0.42);
        contentEl.style.opacity = textOpacity.toFixed(3);
        contentEl.style.visibility = textOpacity <= 0.01 ? "hidden" : "visible";
      }
    }

    const nextSlot = slotIndexForAngle(angleDeg);
    if (!snapAnimRef.current) {
      targetSlotRef.current = nextSlot;
    }
    if (nextSlot !== activeSlotRef.current) {
      activeSlotRef.current = nextSlot;
      setActiveSlot(nextSlot);
    }
  }, []);

  const snapToSlot = useCallback(
    (targetSlot: number, onComplete?: () => void, duration = SNAP_DURATION_MS) => {
      targetSlotRef.current = targetSlot;
      const delta = shortestDeltaToSlot(angleRef.current, targetSlot);
      if (Math.abs(delta) < 0.8 || reduceMotion || !loopActiveRef.current) {
        angleRef.current = angleRef.current + delta;
        applyCubeTransforms(angleRef.current);
        onComplete?.();
        return;
      }

      snapAnimRef.current = {
        startAngle: angleRef.current,
        targetAngle: angleRef.current + delta,
        startTime: null,
        duration,
        onComplete,
      };
    },
    [applyCubeTransforms, reduceMotion],
  );

  const openEnlargedFace = useCallback(
    (faceIdx: number, slotForSnap?: number, openerEl?: HTMLElement | null) => {
      returnFocusElRef.current = openerEl ?? cubeStageRef.current;
      pausedForModalRef.current = true;
      velocityRef.current = 0;

      const targetSlot = slotForSnap !== undefined ? slotForSnap : faceIdx % 4;
      if (reduceMotion) {
        setEnlargedIndex(faceIdx);
        return;
      }

      snapToSlot(targetSlot, () => {
        setEnlargedIndex(faceIdx);
      });
    },
    [reduceMotion, snapToSlot],
  );

  const handleCloseModal = useCallback(() => {
    setEnlargedIndex(null);
    pausedForModalRef.current = false;
    velocityRef.current = 0;

    requestAnimationFrame(() => {
      returnFocusElRef.current?.focus();
    });
  }, []);

  const handleSelectModalFace = useCallback(
    (nextFaceIndex: number) => {
      setEnlargedIndex(nextFaceIndex);
      if (!reduceMotion) {
        snapToSlot(nextFaceIndex % 4);
      }
    },
    [reduceMotion, snapToSlot],
  );

  // Main requestAnimationFrame loop: runs ONLY when not reduced-motion, in viewport, and tab visible
  useEffect(() => {
    if (reduceMotion) {
      loopActiveRef.current = false;
      return;
    }
    applyCubeTransforms(angleRef.current);
    if (!inView || !tabVisible) {
      loopActiveRef.current = false;
      return;
    }

    loopActiveRef.current = true;
    let rafId = 0;
    let lastTime = 0;

    const tick = (now: number) => {
      const dt = lastTime > 0 ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;

      const snap = snapAnimRef.current;
      if (snap) {
        if (snap.startTime === null) {
          snap.startTime = now;
        }
        const rawProgress = (now - snap.startTime) / Math.max(1, snap.duration);
        const progress = Math.min(1, Math.max(0, rawProgress));
        const eased = easeOutCubic(progress);
        angleRef.current = snap.startAngle + (snap.targetAngle - snap.startAngle) * eased;
        applyCubeTransforms(angleRef.current);

        if (progress >= 1) {
          snapAnimRef.current = null;
          snap.onComplete?.();
        }
      } else if (!draggingRef.current && !pausedForModalRef.current) {
        const targetSpeed = hoveredRef.current ? HOVER_SPEED_DEG_SEC : IDLE_SPEED_DEG_SEC;
        const blend = 1 - Math.exp(-dt * 4.2);
        velocityRef.current += (targetSpeed - velocityRef.current) * blend;
        angleRef.current += velocityRef.current * dt;
        applyCubeTransforms(angleRef.current);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      loopActiveRef.current = false;
      cancelAnimationFrame(rafId);
    };
  }, [reduceMotion, inView, tabVisible, applyCubeTransforms]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (pausedForModalRef.current || snapAnimRef.current?.onComplete) return;

    const faceTarget = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-cube-slot]");
    const parsedSlot = faceTarget ? Number(faceTarget.dataset["cubeSlot"]) : NaN;

    snapAnimRef.current = null;
    draggingRef.current = true;
    dragMovedRef.current = false;
    pointerStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      downSlot: Number.isFinite(parsedSlot) ? parsedSlot : null,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable in synthetic test runs
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || pointerStateRef.current.pointerId !== e.pointerId) return;

    const now = performance.now();
    const totalMove = Math.hypot(
      e.clientX - pointerStateRef.current.startX,
      e.clientY - pointerStateRef.current.startY,
    );
    if (totalMove > DRAG_THRESHOLD_PX) {
      dragMovedRef.current = true;
      e.currentTarget.style.userSelect = "none";
    }

    const dx = e.clientX - pointerStateRef.current.lastX;
    const dt = Math.max(0.004, (now - pointerStateRef.current.lastTime) / 1000);
    const deltaDeg = dx * DEG_PER_PX;
    angleRef.current += deltaDeg;
    const instVel = Math.max(-280, Math.min(280, deltaDeg / dt));
    velocityRef.current = velocityRef.current * 0.5 + instVel * 0.5;

    pointerStateRef.current.lastX = e.clientX;
    pointerStateRef.current.lastTime = now;
    applyCubeTransforms(angleRef.current);
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    if (!draggingRef.current || pointerStateRef.current.pointerId !== e.pointerId) return;

    e.currentTarget.style.userSelect = "";
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    const wasDrag = dragMovedRef.current;
    const downSlot = pointerStateRef.current.downSlot;
    draggingRef.current = false;
    pointerStateRef.current.pointerId = null;
    pointerStateRef.current.downSlot = null;

    if (cancelled) {
      dragMovedRef.current = false;
      velocityRef.current = IDLE_SPEED_DEG_SEC;
      return;
    }

    if (wasDrag) {
      suppressClickUntilRef.current = performance.now() + 120;
    } else {
      const safeSlot = downSlot !== null ? downSlot : activeSlotRef.current;
      const slotEntry = cubeSlots[safeSlot] ?? cubeSlots[0];
      if (slotEntry) {
        suppressClickUntilRef.current = performance.now() + 120;
        openEnlargedFace(slotEntry.faceIndex, slotEntry.slot, cubeStageRef.current);
      }
    }
    dragMovedRef.current = false;
  };

  const handleCubeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      snapToSlot((targetSlotRef.current + 1) % 4);
      velocityRef.current = 0;
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      snapToSlot((targetSlotRef.current + 3) % 4);
      velocityRef.current = 0;
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const slotEntry = cubeSlots[targetSlotRef.current] ?? cubeSlots[0];
      if (slotEntry) {
        openEnlargedFace(slotEntry.faceIndex, slotEntry.slot, cubeStageRef.current);
      }
    }
  };

  const activeSlotObj = cubeSlots[activeSlot] ?? cubeSlots[0];
  const activeAccentTheme = activeSlotObj
    ? CUBE_ACCENT_THEMES[activeSlotObj.accent]
    : CUBE_ACCENT_THEMES.pink;
  const activeDomId = `${faceDomPrefix}-face-${activeSlot}`;

  return (
    <section
      id="about"
      ref={sectionRef}
      aria-label={mainHeading}
      className="relative overflow-visible px-4 py-20 scroll-mt-16 sm:py-28 md:px-16 md:py-36"
    >
      <div className="mx-auto max-w-6xl">
        {/* Main section heading (single heading, editable via settings.about_heading) */}
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4 sm:mb-14">
          <SplitHeading
            text={mainHeading}
            className="max-w-4xl font-display text-3xl font-black uppercase leading-[0.95] break-words sm:text-5xl md:text-7xl"
          />
          {!reduceMotion && (
            <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-muted-foreground">
              Drag left / right or tap a face
            </span>
          )}
        </div>

        {reduceMotion ? (
          /* Static 2x2 accessible glass grid fallback for prefers-reduced-motion */
          <div
            data-about-cube-reduced-grid="true"
            className="mx-auto grid max-w-5xl grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6"
          >
            {faces.map((face, idx) => {
              const theme = CUBE_ACCENT_THEMES[accentForCubeSlot(idx)];
              return (
                <button
                  key={face.id}
                  ref={(el) => {
                    gridBtnRefs.current[idx] = el;
                  }}
                  type="button"
                  aria-label={face.title}
                  onClick={() => openEnlargedFace(idx, idx % 4, gridBtnRefs.current[idx])}
                  className="about-cube-glass-card group min-h-[250px] rounded-2xl border text-left transition-transform hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
                  style={{
                    borderColor: theme.borderColor,
                    backgroundImage: theme.glassBg,
                    boxShadow: theme.glowShadow,
                  }}
                >
                  <CubeFaceContent face={face} />
                </button>
              );
            })}
          </div>
        ) : (
          /* Pure CSS 3D single-axis rotateY sideways carousel */
          <div className="relative flex flex-col items-center justify-center py-6 sm:py-10">
            {/* Soft neon floor glow under the cube */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-2 left-1/2 h-24 w-[min(78vw,460px)] -translate-x-1/2 rounded-full opacity-85 blur-3xl transition-all duration-700 sm:h-28"
              style={{ background: activeAccentTheme.floorGlow }}
            />

            {/* Focusable interactive 3D cube viewport */}
            <div
              ref={cubeStageRef}
              tabIndex={0}
              role="region"
              aria-roledescription="3D rotating showcase"
              aria-label="About GenZone 3D cube. Use Left and Right arrows to turn faces, or Enter to enlarge."
              aria-activedescendant={activeDomId}
              data-about-cube-stage="true"
              onKeyDown={handleCubeKeyDown}
              onPointerEnter={() => {
                hoveredRef.current = true;
              }}
              onPointerLeave={() => {
                hoveredRef.current = false;
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => finishPointer(e, false)}
              onPointerCancel={(e) => finishPointer(e, true)}
              className="about-cube-stage relative my-6 cursor-grab rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-cyan/80 focus-visible:ring-offset-8 focus-visible:ring-offset-background active:cursor-grabbing sm:my-10"
              style={{ touchAction: "pan-y" }}
            >
              <div ref={prismRef} className="about-cube-prism relative">
                {cubeSlots.map(({ slot, faceIndex, face, accent }) => {
                  const theme = CUBE_ACCENT_THEMES[accent];
                  const faceRy = `${slot * 90}deg`;
                  return (
                    <div
                      key={`${slot}-${face.id}`}
                      id={`${faceDomPrefix}-face-${slot}`}
                      ref={(el) => {
                        faceRefs.current[slot] = el;
                      }}
                      data-cube-slot={slot}
                      data-cube-face-index={faceIndex}
                      role="button"
                      tabIndex={-1}
                      aria-label={face.title}
                      onClick={(e) => {
                        if (performance.now() < suppressClickUntilRef.current) return;
                        e.stopPropagation();
                        openEnlargedFace(faceIndex, slot, cubeStageRef.current);
                      }}
                      className="about-cube-face group absolute inset-0 rounded-2xl border"
                      style={
                        {
                          "--face-ry": faceRy,
                          borderColor: theme.borderColor,
                          backgroundImage: theme.glassBg,
                          boxShadow: theme.glowShadow,
                        } as React.CSSProperties
                      }
                    >
                      <CubeFaceContent
                        face={face}
                        contentRef={(el) => {
                          contentRefs.current[slot] = el;
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Compact left/right face controls & indicator dots */}
            <div className="relative z-10 mt-6 flex items-center gap-4 sm:mt-8">
              <button
                type="button"
                aria-label="Rotate to previous cube face"
                onClick={() => {
                  snapToSlot((targetSlotRef.current + 3) % 4);
                  velocityRef.current = 0;
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white/75 transition-colors hover:border-cyan hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <ChevronLeft size={16} />
              </button>

              <div
                className="flex items-center gap-2.5"
                role="group"
                aria-label="Cube face indicators"
              >
                {cubeSlots.map(({ slot, face, accent }) => {
                  const theme = CUBE_ACCENT_THEMES[accent];
                  const isActive = activeSlot === slot;
                  return (
                    <button
                      key={`dot-${slot}`}
                      type="button"
                      aria-label={`Show ${face.title}`}
                      aria-current={isActive ? "true" : undefined}
                      onClick={() => {
                        snapToSlot(slot);
                        velocityRef.current = 0;
                      }}
                      className={`h-2.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan ${
                        isActive ? "w-7" : "w-2.5 opacity-45 hover:opacity-80"
                      }`}
                      style={{
                        background: isActive ? theme.dotColor : "rgba(255,255,255,0.45)",
                      }}
                    />
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Rotate to next cube face"
                onClick={() => {
                  snapToSlot((targetSlotRef.current + 1) % 4);
                  velocityRef.current = 0;
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white/75 transition-colors hover:border-cyan hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      <AboutCubeModal
        faces={faces}
        activeIndex={enlargedIndex}
        onSelectIndex={handleSelectModalFace}
        onClose={handleCloseModal}
      />
    </section>
  );
}
