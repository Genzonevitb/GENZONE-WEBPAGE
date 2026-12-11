import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useSiteConfig } from "@/lib/config-context";
import {
  DEFAULT_ABOUT_VOICES,
  DEFAULT_VOICES_HEADING,
  DEFAULT_VOICES_LABEL,
  normalizeVoiceAccent,
  sortVisibleVoices,
  VOICE_ACCENT_THEMES,
  type AboutVoiceMessage,
} from "@/content/aboutVoices";
import { SplitHeading } from "./shared";
import { AboutVoicesModal, VoiceAvatar } from "./AboutVoicesModal";
import "./AboutVoicesStrip.css";

const DRAG_THRESHOLD_PX = 6;
const CARD_WIDTH_FALLBACK_PX = 444; // ~420px rectangle + 24px gap
const GAP_PX = 24;
const GLIDE_SPEED_PX_SEC = 48;

function VoiceGlassCard({
  item,
  onSelect,
  isDuplicate = false,
  buttonRef,
}: {
  item: AboutVoiceMessage;
  onSelect: (opener: HTMLElement | null) => void;
  isDuplicate?: boolean;
  buttonRef?: ((el: HTMLButtonElement | null) => void) | undefined;
}) {
  const accent = normalizeVoiceAccent(item.accent);
  const theme = VOICE_ACCENT_THEMES[accent];

  return (
    <button
      ref={buttonRef}
      type="button"
      tabIndex={isDuplicate ? -1 : 0}
      aria-hidden={isDuplicate ? "true" : undefined}
      aria-label={isDuplicate ? undefined : `${item.heading} — ${item.person_name}`}
      onClick={(e) => onSelect(e.currentTarget)}
      className="about-voice-card group relative flex h-[235px] w-[82vw] max-w-[360px] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan sm:h-[260px] sm:w-[420px] sm:max-w-none sm:p-6"
      style={{
        borderColor: theme.borderColor,
        backgroundImage: theme.glassBg,
        boxShadow: theme.glowShadow,
      }}
    >
      {/* Subtle diagonal glass sheen */}
      <div className="about-voice-sheen pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Top: accent dot + prominent heading + excerpt */}
      <div className="relative z-10 min-h-0 flex-1 flex flex-col">
        <div className="flex items-start gap-2.5">
          <span
            className="mt-2 h-2 w-2 shrink-0 rounded-full"
            style={{ background: theme.dotColor }}
          />
          <h3
            className="font-display text-lg font-black uppercase leading-[1.08] tracking-tight text-white sm:text-xl"
            style={{ textShadow: "0 2px 14px rgba(0, 0, 0, 0.85)" }}
          >
            {item.heading}
          </h3>
        </div>

        <p
          className="mt-2.5 line-clamp-4 whitespace-pre-line font-sans text-[13.5px] leading-relaxed text-white/90 sm:mt-3 sm:text-[14.5px]"
          style={{ textShadow: "0 1px 10px rgba(0, 0, 0, 0.85)" }}
        >
          {item.message}
        </p>
      </div>

      {/* Bottom: optional circular portrait (only when uploaded), name, role, and read cue */}
      <div className="relative z-10 mt-3 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
        <div className="flex min-w-0 items-center gap-3">
          <VoiceAvatar
            photoUrl={item.photo_url}
            name={item.person_name}
            borderColor={theme.borderColor}
            sizeClass="h-10 w-10"
          />
          <div className="min-w-0">
            <p className="truncate font-sans text-sm font-bold text-white">{item.person_name}</p>
            {item.person_role && (
              <p className="truncate font-mono text-[10px] uppercase tracking-widest text-muted-foreground mt-0.5">
                {item.person_role}
              </p>
            )}
          </div>
        </div>

        <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.2em] text-white/55 transition-colors group-hover:text-cyan">
          Read →
        </span>
      </div>
    </button>
  );
}

export function AboutVoicesStrip() {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackViewportRef = useRef<HTMLDivElement>(null);
  const trackElRef = useRef<HTMLDivElement>(null);
  const primaryGroupRef = useRef<HTMLDivElement>(null);
  const snapScrollRef = useRef<HTMLDivElement>(null);
  const cardBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const returnFocusElRef = useRef<HTMLElement | null>(null);

  const siteConfig = useSiteConfig();
  const rawLabel = siteConfig["about_voices_label"];
  const rawHeading = siteConfig["about_voices_heading"];
  const sectionLabel =
    typeof rawLabel === "string" && rawLabel.trim().length > 0
      ? rawLabel.trim()
      : DEFAULT_VOICES_LABEL;
  const sectionHeading =
    typeof rawHeading === "string" && rawHeading.trim().length > 0
      ? rawHeading.trim()
      : DEFAULT_VOICES_HEADING;

  const [messages, setMessages] = useState<AboutVoiceMessage[]>(() =>
    sortVisibleVoices(DEFAULT_ABOUT_VOICES),
  );
  const [hasLoadedDb, setHasLoadedDb] = useState(false);
  const [modalIndex, setModalIndex] = useState<number | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  // Physics refs for transform-only rAF loop (zero React re-renders per frame)
  const offsetPxRef = useRef(0);
  const loopWidthPxRef = useRef(CARD_WIDTH_FALLBACK_PX * 4);
  const velocityPxRef = useRef(-GLIDE_SPEED_PX_SEC);
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);
  const draggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const modalOpenRef = useRef(false);
  modalOpenRef.current = modalIndex !== null;

  const dragStateRef = useRef({
    pointerId: null as number | null,
    captured: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
  });

  // Load visible voices ordered strictly by sort_order ASC, created_at ASC
  useEffect(() => {
    let mounted = true;

    async function loadVoices() {
      try {
        const { data, error } = await supabase
          .from("about_messages")
          .select(
            "id, sort_order, heading, message, person_name, person_role, photo_url, accent, is_visible, created_at",
          )
          .eq("is_visible", true)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true })
          .limit(50);

        if (!mounted) return;
        if (!error && Array.isArray(data)) {
          setMessages(sortVisibleVoices(data as AboutVoiceMessage[]));
          setHasLoadedDb(true);
        }
      } catch {
        // Keep built-in seed voices quietly on network/table error
      }
    }

    loadVoices();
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

  // Pause rAF when strip is off-screen
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.02 },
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

  const isLoopMode = !reduceMotion && messages.length > 0;
  const repeatBufferCount = messages.length <= 1 ? 4 : messages.length <= 3 ? 2 : 1;

  // Measure single track cycle width whenever loop items resize
  useEffect(() => {
    if (!isLoopMode) return;
    const groupEl = primaryGroupRef.current;
    if (!groupEl) return;

    const measure = () => {
      const measured = groupEl.getBoundingClientRect().width;
      const fallback = messages.length * CARD_WIDTH_FALLBACK_PX;
      loopWidthPxRef.current = measured > 10 ? measured + GAP_PX : fallback;
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(groupEl);
    return () => ro.disconnect();
  }, [isLoopMode, messages.length]);

  const applyTrackTransform = useCallback((rawOffsetPx: number) => {
    const track = trackElRef.current;
    const loopW = Math.max(1, loopWidthPxRef.current);
    let wrapped = rawOffsetPx % loopW;
    if (wrapped > 0) wrapped -= loopW;
    offsetPxRef.current = wrapped;
    if (track) {
      track.style.transform = `translate3d(${wrapped.toFixed(2)}px, 0, 0)`;
    }
  }, []);

  // Continuous GPU-composited sideways glide loop + inertia
  useEffect(() => {
    if (!isLoopMode) {
      if (trackElRef.current) {
        trackElRef.current.style.transform = "";
      }
      return;
    }

    applyTrackTransform(offsetPxRef.current);
    if (!inView || !tabVisible) return;

    let rafId = 0;
    let lastTime = 0;

    const tick = (now: number) => {
      const dt = lastTime > 0 ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;

      if (!draggingRef.current) {
        const paused = hoveredRef.current || focusedRef.current || modalOpenRef.current;
        const targetSpeed = paused ? 0 : -GLIDE_SPEED_PX_SEC;
        const blend = 1 - Math.exp(-dt * (paused ? 6 : 3.6));
        velocityPxRef.current += (targetSpeed - velocityPxRef.current) * blend;

        if (Math.abs(velocityPxRef.current) > 0.25) {
          applyTrackTransform(offsetPxRef.current + velocityPxRef.current * dt);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isLoopMode, inView, tabVisible, messages.length, applyTrackTransform]);

  const handleOpenCard = useCallback((idx: number, openerEl: HTMLElement | null) => {
    if (performance.now() < suppressClickUntilRef.current) return;
    returnFocusElRef.current = openerEl ?? cardBtnRefs.current[idx] ?? null;
    setModalIndex(idx);
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalIndex(null);
    requestAnimationFrame(() => {
      returnFocusElRef.current?.focus();
    });
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isLoopMode) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    draggingRef.current = true;
    dragMovedRef.current = false;
    dragStateRef.current = {
      pointerId: e.pointerId,
      captured: false,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || dragStateRef.current.pointerId !== e.pointerId) return;

    const now = performance.now();
    const totalMove = Math.hypot(
      e.clientX - dragStateRef.current.startX,
      e.clientY - dragStateRef.current.startY,
    );
    if (totalMove > DRAG_THRESHOLD_PX) {
      dragMovedRef.current = true;
      e.currentTarget.style.userSelect = "none";
      if (!dragStateRef.current.captured) {
        dragStateRef.current.captured = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore in synthetic test runs
        }
      }
    }

    const dx = e.clientX - dragStateRef.current.lastX;
    const dt = Math.max(0.004, (now - dragStateRef.current.lastTime) / 1000);
    applyTrackTransform(offsetPxRef.current + dx);
    const instVel = Math.max(-1400, Math.min(1400, dx / dt));
    velocityPxRef.current = velocityPxRef.current * 0.45 + instVel * 0.55;

    dragStateRef.current.lastX = e.clientX;
    dragStateRef.current.lastTime = now;
  };

  const finishPointer = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    if (!draggingRef.current || dragStateRef.current.pointerId !== e.pointerId) return;

    e.currentTarget.style.userSelect = "";
    if (dragStateRef.current.captured) {
      try {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }

    const wasDrag = dragMovedRef.current;
    draggingRef.current = false;
    dragStateRef.current.pointerId = null;
    dragStateRef.current.captured = false;
    dragMovedRef.current = false;

    if (!cancelled && wasDrag) {
      suppressClickUntilRef.current = performance.now() + 140;
    }
  };

  const scrollReducedRow = (dir: -1 | 1) => {
    const scroller = snapScrollRef.current;
    if (!scroller) return;
    scroller.scrollBy({ left: dir * CARD_WIDTH_FALLBACK_PX, behavior: "auto" });
  };

  // Quietly hide when DB succeeded and all messages are hidden/empty
  if (hasLoadedDb && messages.length === 0) {
    return null;
  }

  return (
    <div ref={rootRef} data-about-voices-section="true" className="mt-16 sm:mt-24">
      <div className="mx-auto max-w-6xl">
        {/* Voices section label + heading */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10">
          <div>
            <div className="mb-3 flex items-center gap-3 font-mono text-xs uppercase tracking-[0.28em] text-muted-foreground">
              <span className="h-px w-8 bg-cyan/70" aria-hidden="true" />
              <span className="text-cyan">{sectionLabel}</span>
            </div>
            <SplitHeading
              text={sectionHeading}
              className="max-w-3xl font-display text-2xl font-black uppercase leading-[0.98] break-words sm:text-4xl md:text-5xl"
            />
          </div>

          {reduceMotion && messages.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Scroll voices left"
                onClick={() => scrollReducedRow(-1)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white/80 transition-colors hover:border-cyan hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                aria-label="Scroll voices right"
                onClick={() => scrollReducedRow(1)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white/80 transition-colors hover:border-cyan hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </div>

      {reduceMotion ? (
        /* prefers-reduced-motion: horizontally scrollable snap row */
        <div
          ref={snapScrollRef}
          data-voices-mode="reduced-scroll"
          className="about-voices-scroll-row mx-auto flex max-w-6xl snap-x snap-mandatory gap-6 overflow-x-auto px-2 py-6"
        >
          {messages.map((item, idx) => (
            <VoiceGlassCard
              key={item.id}
              item={item}
              buttonRef={(el) => {
                cardBtnRefs.current[idx] = el;
              }}
              onSelect={(opener) => handleOpenCard(idx, opener)}
            />
          ))}
        </div>
      ) : (
        /* Continuous transform-based sideways glide + pointer drag */
        <div
          ref={trackViewportRef}
          data-voices-mode="loop"
          aria-roledescription="carousel"
          aria-label={sectionLabel}
          onMouseEnter={() => {
            hoveredRef.current = true;
          }}
          onMouseLeave={() => {
            hoveredRef.current = false;
          }}
          onFocus={() => {
            focusedRef.current = true;
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              focusedRef.current = false;
            }
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishPointer(e, false)}
          onPointerCancel={(e) => finishPointer(e, true)}
          className="about-voices-mask relative cursor-grab py-6 sm:py-8 active:cursor-grabbing"
          style={{ touchAction: "pan-y" }}
        >
          <div ref={trackElRef} className="about-voices-track gap-6">
            <div ref={primaryGroupRef} className="flex shrink-0 items-stretch gap-6">
              {messages.map((item, idx) => (
                <VoiceGlassCard
                  key={item.id}
                  item={item}
                  buttonRef={(el) => {
                    cardBtnRefs.current[idx] = el;
                  }}
                  onSelect={(opener) => handleOpenCard(idx, opener)}
                />
              ))}
            </div>
            {Array.from({ length: repeatBufferCount }, (_, copyIdx) => (
              <div
                key={`copy-${copyIdx}`}
                className="flex shrink-0 items-stretch gap-6"
                aria-hidden="true"
              >
                {messages.map((item, idx) => (
                  <VoiceGlassCard
                    key={`loop-${copyIdx}-${item.id}`}
                    item={item}
                    isDuplicate
                    onSelect={() => handleOpenCard(idx, cardBtnRefs.current[idx] ?? null)}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <AboutVoicesModal
        messages={messages}
        activeIndex={modalIndex}
        onSelectIndex={setModalIndex}
        onClose={handleCloseModal}
      />
    </div>
  );
}
