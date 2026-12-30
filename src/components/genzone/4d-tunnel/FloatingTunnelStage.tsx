import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOptionalScroll3D } from "@/components/genzone/Scroll3D";
import { supabase } from "@/lib/supabase";
import { useSiteConfig } from "@/lib/config-context";
import { resolveScene2TvConfig } from "@/lib/siteConfigResolvers";
import { sortVisibleVoices, type AboutVoiceMessage } from "@/content/aboutVoices";
import { EDITORIAL_TYPE_ENABLED, TUNNEL_FIX_ENABLED } from "@/components/genzone/scene1/config";
import { getEditorialCopy, useEditorialCopy, type EditorialCopyBundle } from "./editorialCopy";
import {
  NATIVE_TOUCH_SCROLL,
  getHeroStableViewportHeight,
  getStableViewportHeight,
  isMobileTouchViewport,
  markProgrammaticScrollIntent,
  registerCancellableSmoothScroll,
  shouldIgnoreMobileResize,
} from "@/lib/mobileScrollStability";
import {
  DEFAULT_SCENE2_CARDS,
  DEFAULT_SCENE2_TESTIMONIALS,
  type Scene2InfoCard,
} from "./constants";
import { createFloatingTunnelEngine, type FloatingTunnelEngineHandle } from "./floatingTunnelScene";
import { RetroTVFrame } from "./RetroTVFrame";
import { RetroTVStage } from "./RetroTVStage";
import { TVBroadcastScreen, type TVStepSignal } from "./TVBroadcastScreen";
import "./scene2.css";
import "./tunnel.css";
import "./floatingTunnel.css";

const DEFAULT_TV_HEADING = "GenZone Broadcast";
const TV_DWELL_FRAC = 0.935; // 0..0.935 sweeps beats 0..portalEnd; short settle before #events rises into view
const PORTAL_OPEN_START = 0.14; // Legacy threshold when TUNNEL_FIX_ENABLED = false
const PORTAL_OPEN_START_FIXED = 0.25; // Reveals portal strictly after logo scatter clears center (explodeStart 0.12)
const PORTAL_OPEN_END = 0.57; // Completes full-bleed portal takeover across the viewport

type BeatKind = "heading" | "section" | "leader" | "portal";

type AccentKey = "cyan" | "amber" | "pink";

interface StoryBeat {
  id: string;
  chapter: number;
  kind: BeatKind;
  accentKey: AccentKey;
  title: string;
  category: string;
  venue: string;
  year: string;
  dotColor: string;
  kickerNum?: string;
  kickerLabel?: string;
  chapterLabel?: string;
  subtitle?: string;
  headline?: string;
  body?: string;
  extraCards?: readonly Scene2InfoCard[];
  roleBadge?: string;
  counterLabel?: string;
  quote?: string;
  attributionName?: string;
  attributionRole?: string;
}

interface ChapterHeadingCfg {
  chapter: number;
  heroIndex: number;
  activeUntil: number;
  accentKey: AccentKey;
  kickerNum: string;
  kickerLabel: string;
  kicker: string;
  heading: string;
  subtitle: string;
  showScrollCue: boolean;
}

const CHAPTER_ACCENTS: readonly AccentKey[] = ["cyan", "amber", "pink", "cyan", "amber"];

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

const SECTION_META: ReadonlyArray<{ headlineFallback: string; venue: string; year: string }> = [
  {
    headlineFallback: "Designers, coders, filmmakers, artists — built to create.",
    venue: "PEOPLE & VIBE",
    year: "SECTION 01",
  },
  {
    headlineFallback: "Build things worth showing up for.",
    venue: "HANDS-ON CRAFT",
    year: "SECTION 02",
  },
  {
    headlineFallback: "Louder creativity. Bolder ideas. No limits.",
    venue: "CAMPUS STAGE",
    year: "SECTION 03",
  },
  {
    headlineFallback: "Not another club.",
    venue: "NOT ANOTHER CLUB",
    year: "SECTION 04",
  },
];

function buildNarrativeStructure(
  cards: readonly Scene2InfoCard[],
  messages: readonly AboutVoiceMessage[],
  editorialCopy: EditorialCopyBundle,
): { headings: ChapterHeadingCfg[]; beats: StoryBeat[]; portalBeatIndex: number } {
  const primaryCards = cards.slice(0, 4);
  const extraCards = cards.slice(4);
  const beats: StoryBeat[] = [];
  const headings: ChapterHeadingCfg[] = [];

  primaryCards.forEach((card, idx) => {
    const chapterNum = idx + 1;
    const num = (card.number || String(chapterNum).padStart(2, "0")).trim();
    const meta = SECTION_META[idx] ?? SECTION_META[0]!;
    const edSlide = editorialCopy.slides[idx] ?? editorialCopy.slides[0]!;
    const accentKey = CHAPTER_ACCENTS[idx] ?? "cyan";
    const heroIndex = beats.length;
    const sectionIndex = heroIndex + 1;

    headings.push({
      chapter: chapterNum,
      heroIndex,
      activeUntil: sectionIndex,
      accentKey,
      kickerNum: num,
      kickerLabel: edSlide.kickerLabel,
      kicker: EDITORIAL_TYPE_ENABLED ? `${num} ${edSlide.kickerLabel}` : `${num} · GENZONE COLLECTIVE`,
      heading: EDITORIAL_TYPE_ENABLED
        ? idx === 0
          ? "About Us"
          : card.title
        : idx === 0
          ? "ABOUT US"
          : card.title.toUpperCase(),
      subtitle: EDITORIAL_TYPE_ENABLED
        ? editorialCopy.variant === "A" || editorialCopy.variant === "B"
          ? idx === 0
            ? editorialCopy.introSubtitle
            : edSlide.subhead
          : card.teaser || (idx === 0 ? editorialCopy.introSubtitle : edSlide.subhead)
        : card.teaser || "GenZone",
      showScrollCue: idx === 0,
    });

    beats.push({
      id: String(heroIndex).padStart(2, "0"),
      chapter: chapterNum,
      kind: "heading",
      accentKey,
      title: idx === 0 ? "About Us" : card.title,
      category: EDITORIAL_TYPE_ENABLED ? `${num} ${edSlide.kickerLabel}` : `${num} · ${card.title.toUpperCase()}`,
      venue: "HEADING",
      year: EDITORIAL_TYPE_ENABLED ? edSlide.kickerLabel : (card.teaser || "GENZONE").toUpperCase(),
      dotColor: "#d98a4e",
    });

    beats.push({
      id: String(sectionIndex).padStart(2, "0"),
      chapter: chapterNum,
      kind: "section",
      accentKey,
      kickerNum: num,
      kickerLabel: edSlide.kickerLabel,
      chapterLabel: EDITORIAL_TYPE_ENABLED ? `${num} ${edSlide.kickerLabel}` : `${num} · ${card.title.toUpperCase()}`,
      subtitle: card.teaser,
      headline: EDITORIAL_TYPE_ENABLED ? edSlide.subhead : meta.headlineFallback,
      body: card.body,
      ...(idx === 3 && extraCards.length > 0 ? { extraCards } : {}),
      title: card.title,
      category: EDITORIAL_TYPE_ENABLED ? `${num} ${edSlide.kickerLabel}` : `${num} · ${card.title.toUpperCase()}`,
      venue: meta.venue,
      year: meta.year,
      dotColor: "#d98a4e",
    });
  });

  // Chapter 5: Panel Voices heading + one separated leader beat per visible message
  const voicesHeroIndex = beats.length;
  const activeMsgs = messages.length > 0 ? messages : DEFAULT_SCENE2_TESTIMONIALS;
  const lastMsgIndex = voicesHeroIndex + activeMsgs.length;

  headings.push({
    chapter: 5,
    heroIndex: voicesHeroIndex,
    activeUntil: lastMsgIndex,
    accentKey: "amber",
    kickerNum: "05",
    kickerLabel: editorialCopy.leadership.kickerLabel,
    kicker: EDITORIAL_TYPE_ENABLED ? `05 ${editorialCopy.leadership.kickerLabel}` : "05 · LEADERSHIP & FACULTY",
    heading: EDITORIAL_TYPE_ENABLED ? editorialCopy.leadership.heading : "PANEL VOICES",
    subtitle: EDITORIAL_TYPE_ENABLED
      ? editorialCopy.leadership.subtitle
      : "Messages from the panel, one by one",
    showScrollCue: false,
  });

  beats.push({
    id: String(voicesHeroIndex).padStart(2, "0"),
    chapter: 5,
    kind: "heading",
    accentKey: "amber",
    title: EDITORIAL_TYPE_ENABLED ? editorialCopy.leadership.heading : "Panel Voices",
    category: EDITORIAL_TYPE_ENABLED ? `05 ${editorialCopy.leadership.kickerLabel}` : "05 · PANEL MESSAGES",
    venue: "HEADING",
    year: EDITORIAL_TYPE_ENABLED ? editorialCopy.leadership.subtitle : "FACULTY & LEADERSHIP",
    dotColor: "#c99466",
  });

  const totalMsgs = activeMsgs.length;
  activeMsgs.forEach((msg, mIdx) => {
    const idx = beats.length;
    const countLabel = EDITORIAL_TYPE_ENABLED
      ? editorialCopy.leadership.formatCounter(mIdx, totalMsgs, msg.heading)
      : `${String(mIdx + 1).padStart(2, "0")} / ${String(totalMsgs).padStart(2, "0")}`;
    beats.push({
      id: String(idx).padStart(2, "0"),
      chapter: 5,
      kind: "leader",
      accentKey: "amber",
      chapterLabel: EDITORIAL_TYPE_ENABLED ? countLabel : `PANEL MESSAGE · ${countLabel}`,
      roleBadge: EDITORIAL_TYPE_ENABLED ? msg.heading : msg.heading.toUpperCase(),
      counterLabel: countLabel,
      quote: msg.message,
      attributionName: msg.person_name,
      attributionRole: msg.person_role || "GenZone Leadership",
      title: msg.heading,
      category: EDITORIAL_TYPE_ENABLED ? `${msg.heading} · ${countLabel}` : `PANEL MESSAGE ${countLabel}`,
      venue: msg.person_name.toUpperCase(),
      year: msg.person_role ? msg.person_role.toUpperCase() : "LEADERSHIP",
      dotColor: "#c99466",
    });
  });

  const portalBeatIndex = beats.length;
  beats.push({
    id: String(portalBeatIndex).padStart(2, "0"),
    chapter: 5,
    kind: "portal",
    accentKey: "cyan",
    title: "Broadcast Portal",
    category: "PORTAL EXIT",
    venue: "WHITE FLASH",
    year: "TV HANDOFF",
    dotColor: "#f5f7ff",
  });

  return { headings, beats, portalBeatIndex };
}

function FloatingTunnelFallback({
  cards,
  messages,
}: {
  cards: readonly Scene2InfoCard[];
  messages: readonly AboutVoiceMessage[];
}) {
  const ed = getEditorialCopy();
  return (
    <section
      id="about"
      aria-label="About GenZone"
      data-scene2-section="true"
      data-scene2-mode="floating-fallback"
      data-scroll3d-emerge="true"
      data-emerge-active="true"
      className="relative z-10 w-full bg-[#13202d] text-[#eef4fa]"
    >
      <div className="mx-auto max-w-4xl px-5 py-24 space-y-12">
        <div className="space-y-8">
          {cards.map((c, idx) => {
            const num = (c.number || String(idx + 1).padStart(2, "0")).trim();
            const edSlide = ed.slides[idx] ?? ed.slides[0]!;
            const accentKey = CHAPTER_ACCENTS[idx] ?? "cyan";
            return (
              <article key={c.id} className="border-b border-white/10 pb-8" data-chapter-accent={accentKey}>
                {EDITORIAL_TYPE_ENABLED ? (
                  <div className="ft-chapter-kicker">
                    <span className="ft-kicker-num" data-chapter-accent={accentKey}>
                      {num}
                    </span>{" "}
                    <span>{edSlide.kickerLabel}</span>
                  </div>
                ) : (
                  <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#98aec4]">
                    {num} // {c.title}
                  </div>
                )}
                <h2
                  className={
                    EDITORIAL_TYPE_ENABLED
                      ? "ft-fallback-heading mt-2 text-3xl sm:text-4xl"
                      : "mt-2 font-display text-2xl font-bold sm:text-3xl"
                  }
                >
                  {c.title}
                </h2>
                {c.teaser && (
                  <p className={EDITORIAL_TYPE_ENABLED ? "ft-fallback-subhead mt-1.5" : "mt-1 text-sm text-[#d98a4e]"}>
                    {c.teaser}
                  </p>
                )}
                <p className={EDITORIAL_TYPE_ENABLED ? "ft-fallback-body mt-3" : "mt-3 text-base leading-relaxed text-[#cfdbe8]"}>
                  {c.body}
                </p>
              </article>
            );
          })}
        </div>
        <div className="space-y-6">
          {EDITORIAL_TYPE_ENABLED ? (
            <div className="ft-chapter-kicker">
              <span className="ft-kicker-num" data-chapter-accent="amber">
                05
              </span>{" "}
              <span>{ed.leadership.heading}</span>
            </div>
          ) : (
            <div className="font-mono text-xs uppercase tracking-[0.22em] text-[#c99466]">
              05 · PANEL VOICES
            </div>
          )}
          {messages.map((m, mIdx) => (
            <blockquote key={m.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-6">
              <div
                className={
                  EDITORIAL_TYPE_ENABLED
                    ? "ft-leader-role"
                    : "font-mono text-xs uppercase tracking-[0.18em] text-[#c99466]"
                }
                data-chapter-accent="amber"
              >
                {m.heading} · {ed.leadership.formatCounter(mIdx, messages.length, m.heading)}
              </div>
              <p className={EDITORIAL_TYPE_ENABLED ? "ft-fallback-quote mt-3" : "mt-3 text-lg leading-relaxed"}>
                “{m.message}”
              </p>
              <footer
                className={
                  EDITORIAL_TYPE_ENABLED
                    ? "ft-fallback-attrib mt-3"
                    : "mt-3 font-mono text-xs uppercase tracking-wider text-[#98aec4]"
                }
              >
                — {m.person_name}
                {m.person_role ? ` · ${m.person_role}` : ""}
              </footer>
            </blockquote>
          ))}
        </div>
      </div>
      <RetroTVStage />
    </section>
  );
}

export function FloatingTunnelStage() {
  const reduce = Boolean(useReducedMotion());
  const siteConfig = useSiteConfig();
  const scroll3d = useOptionalScroll3D();
  const scroll3dRef = useRef(scroll3d);
  scroll3dRef.current = scroll3d;

  const sectionRef = useRef<HTMLElement | null>(null);
  const stickyStageRef = useRef<HTMLDivElement | null>(null);
  const entryPortalRingRef = useRef<HTMLDivElement | null>(null);
  const webglContainerRef = useRef<HTMLDivElement | null>(null);
  const boundsRef = useRef({ top: 0, maxScroll: 1, lastW: 0, lastH: 0 });
  const wakeLoopRef = useRef<(() => void) | null>(null);

  const [cards, setCards] = useState<readonly Scene2InfoCard[]>(DEFAULT_SCENE2_CARDS);
  const [messages, setMessages] = useState<readonly AboutVoiceMessage[]>(() =>
    sortVisibleVoices(DEFAULT_SCENE2_TESTIMONIALS),
  );
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);
  const [webglFailed, setWebglFailed] = useState(false);
  const engineRef = useRef<FloatingTunnelEngineHandle | null>(null);
  const galleryUrlsRef = useRef<string[]>([]);
  galleryUrlsRef.current = galleryUrls;

  // Interactive TV states for post-flash Retro TV
  const tvConfig = resolveScene2TvConfig(siteConfig);
  const tvHeading = tvConfig.heading || DEFAULT_TV_HEADING;
  const autoplayDefaultOn = tvConfig.autoplay;

  const [isOff, setIsOff] = useState(false);
  const [isTvPaused, setIsTvPaused] = useState(() => !autoplayDefaultOn);
  const [stepSignal, setStepSignal] = useState<TVStepSignal | null>(null);
  const [tvLoopActive, setTvLoopActive] = useState(false);

  useEffect(() => {
    setIsTvPaused(!autoplayDefaultOn);
  }, [autoplayDefaultOn]);

  const handleTogglePower = useCallback(() => setIsOff((p) => !p), []);
  const handleToggleTvPause = useCallback(() => setIsTvPaused((p) => !p), []);
  const handlePrevMessage = useCallback(
    () => setStepSignal((p) => ({ dir: -1, seq: (p?.seq ?? 0) + 1 })),
    [],
  );
  const handleNextMessage = useCallback(
    () => setStepSignal((p) => ({ dir: 1, seq: (p?.seq ?? 0) + 1 })),
    [],
  );

  // Fetch existing admin tables dynamically with graceful fallback
  useEffect(() => {
    let mounted = true;
    async function loadContent() {
      try {
        const [cardsRes, msgsRes, galleryRes] = await Promise.all([
          supabase
            .from("scene2_info_cards")
            .select("id, sort_order, card_number, title, teaser, body, is_visible, created_at")
            .eq("is_visible", true)
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true })
            .limit(12),
          supabase
            .from("about_messages")
            .select("id, sort_order, heading, message, person_name, person_role, photo_url, accent, is_visible, created_at")
            .eq("is_visible", true)
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true })
            .limit(50),
          supabase
            .from("gallery")
            .select("id, image_url, thumb_url")
            .order("sort_order", { ascending: true })
            .limit(24),
        ]);
        if (!mounted) return;
        if (!cardsRes.error && Array.isArray(cardsRes.data) && cardsRes.data.length > 0) {
          setCards(
            cardsRes.data.map((row) => ({
              id: String(row.id),
              number: String(row.card_number || "01"),
              title: String(row.title || ""),
              teaser: String(row.teaser || ""),
              body: String(row.body || ""),
              draft: true,
            })),
          );
        }
        if (!msgsRes.error && Array.isArray(msgsRes.data) && msgsRes.data.length > 0) {
          setMessages(sortVisibleVoices(msgsRes.data as AboutVoiceMessage[]));
        }
        if (!galleryRes.error && Array.isArray(galleryRes.data) && galleryRes.data.length > 0) {
          const urls = galleryRes.data
            .map((r) => {
              const t = typeof r.thumb_url === "string" ? r.thumb_url.trim() : "";
              const img = typeof r.image_url === "string" ? r.image_url.trim() : "";
              return t || img;
            })
            .filter((src): src is string => src.length > 0);
          if (urls.length > 0) setGalleryUrls(urls);
        }
      } catch {
        // Keep built-in defaults gracefully
      }
    }
    loadContent();
    return () => {
      mounted = false;
    };
  }, []);

  const editorialCopy = useEditorialCopy();
  const narrative = useMemo(() => buildNarrativeStructure(cards, messages, editorialCopy), [cards, messages, editorialCopy]);
  const maxBeatIndex = narrative.portalBeatIndex;
  const portalBeatStart = Math.max(0, maxBeatIndex - 1);

  // Refs for direct 60fps GPU animation without React re-renders per scroll frame
  const burnAmbientRef = useRef<HTMLDivElement | null>(null);
  const portalWhiteFlashRef = useRef<HTMLDivElement | null>(null);
  const portalRadialBurstRef = useRef<HTMLDivElement | null>(null);
  const portalFlashSheetRef = useRef<HTMLDivElement | null>(null);
  const portalCrtStreakRef = useRef<HTMLDivElement | null>(null);
  const tvHandoffStageRef = useRef<HTMLDivElement | null>(null);
  const tvContentSlotRef = useRef<HTMLDivElement | null>(null);

  const headingElRefs = useRef<Array<HTMLDivElement | null>>([]);
  const headingTitleRefs = useRef<Array<HTMLHeadingElement | null>>([]);
  const headingKickerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const headingSubRefs = useRef<Array<HTMLDivElement | null>>([]);
  const headingCueRefs = useRef<Array<HTMLDivElement | null>>([]);
  const headingSizesRef = useRef<Array<{ w: number; h: number; lastBurn: number }>>([]);

  const beatElRefs = useRef<Record<number, HTMLElement | null>>({});
  const beatLineMetaRef = useRef<
    Record<number, Array<{ el: HTMLElement; burning: boolean; lastKey: number | string }>>
  >({});

  const liveRef = useRef({
    scrollTarget: 0,
    scrollCurrent: 0,
    inView: false,
    darkMode: true,
    motionPaused: false,
    lastPortalActive: false,
    lastEmittedCompleted: false,
    viewportW: typeof window !== "undefined" ? window.innerWidth : 1440,
    viewportH: typeof window !== "undefined" ? window.innerHeight : 900,
  });

  const measureHeadings = useCallback(() => {
    narrative.headings.forEach((_, idx) => {
      const el = headingElRefs.current[idx];
      if (!el) return;
      const prev = headingSizesRef.current[idx];
      headingSizesRef.current[idx] = {
        w: Math.max(120, el.offsetWidth),
        h: Math.max(48, el.offsetHeight),
        lastBurn: prev?.lastBurn ?? 0,
      };
    });
  }, [narrative.headings]);

  // Helper to collect animated `.ft-burn-line` elements cleanly after beat list changes
  useEffect(() => {
    const nextMeta: Record<number, Array<{ el: HTMLElement; burning: boolean; lastKey: number | string }>> = {};
    narrative.beats.forEach((beat, idx) => {
      if (beat.kind !== "section" && beat.kind !== "leader") return;
      const root = beatElRefs.current[idx];
      if (!root) return;
      const nodes = Array.from(root.querySelectorAll<HTMLElement>(".ft-burn-line"));
      nextMeta[idx] = nodes.map((el) => ({ el, burning: false, lastKey: "" }));
    });
    beatLineMetaRef.current = nextMeta;
    headingSizesRef.current = narrative.headings.map(() => ({ w: 320, h: 72, lastBurn: -1 }));
    measureHeadings();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(measureHeadings).catch(() => {});
    }
  }, [narrative, measureHeadings]);

  // Scroll helper so chapter rail / prev-next / drawer jump natively via window.scrollTo
  const scrollToBeat = useCallback(
    (beatIdx: number) => {
      const sec = sectionRef.current;
      if (!sec || typeof window === "undefined") return;
      const clampedBeat = clamp(beatIdx, 0, maxBeatIndex);
      const frac = clampedBeat / Math.max(1, maxBeatIndex);
      const pScroll = clampedBeat >= maxBeatIndex ? 0.945 : frac * TV_DWELL_FRAC;
      const rect = sec.getBoundingClientRect();
      const top = rect.top + window.scrollY;
      const vh = NATIVE_TOUCH_SCROLL ? getStableViewportHeight(1) : (window.innerHeight || liveRef.current.viewportH);
      const maxScroll = Math.max(1, sec.offsetHeight - vh);
      if (NATIVE_TOUCH_SCROLL) {
        markProgrammaticScrollIntent(`tunnel-beat:${clampedBeat}`);
        registerCancellableSmoothScroll(() => {
          window.scrollTo({ top: window.scrollY, behavior: "instant" as ScrollBehavior });
        });
      }
      window.scrollTo({
        top: Math.round(top + pScroll * maxScroll),
        behavior: "smooth",
      });
    },
    [maxBeatIndex],
  );

  // Sync native scroll -> target beat index (with mobile URL-bar height guard) + Nav.tsx scroll-spy flag
  useEffect(() => {
    const sec = sectionRef.current;
    if (!sec || typeof window === "undefined") return;

    const bounds = boundsRef.current;
    const measureBounds = (force = false) => {
      const nextW = document.documentElement.clientWidth || window.innerWidth || 1440;
      const rawH = TUNNEL_FIX_ENABLED
        ? (window.visualViewport?.height || window.innerHeight || 900)
        : (window.innerHeight || 900);
      if (!force && shouldIgnoreMobileResize(bounds.lastW, bounds.lastH, nextW, rawH)) {
        return;
      }
      const isTouch = NATIVE_TOUCH_SCROLL
        ? isMobileTouchViewport()
        : nextW < 768 ||
          (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
      if (
        !force &&
        !NATIVE_TOUCH_SCROLL &&
        isTouch &&
        bounds.lastW > 0 &&
        Math.abs(nextW - bounds.lastW) <= 2 &&
        Math.abs(rawH - bounds.lastH) < 120
      ) {
        return;
      }
      const stableH = TUNNEL_FIX_ENABLED
        ? getHeroStableViewportHeight(1)
        : NATIVE_TOUCH_SCROLL
          ? getStableViewportHeight(1)
          : force || !isTouch || Math.abs(nextW - bounds.lastW) > 2
            ? rawH
            : Math.max(bounds.lastH, rawH);
      const r = sec.getBoundingClientRect();
      bounds.top = r.top + window.scrollY;
      bounds.maxScroll = Math.max(1, sec.offsetHeight - stableH);
      bounds.lastW = nextW;
      bounds.lastH = NATIVE_TOUCH_SCROLL ? rawH : stableH;
      liveRef.current.viewportW = nextW;
      liveRef.current.viewportH = stableH;
    };

    const syncScroll = () => {
      const pScroll = clamp((window.scrollY - bounds.top) / bounds.maxScroll, 0, 1);
      const beatProgress = clamp(pScroll / TV_DWELL_FRAC, 0, 1) * maxBeatIndex;
      liveRef.current.scrollTarget = beatProgress;

      const s3d = scroll3dRef.current;
      if (s3d?.active) {
        const heroP = TUNNEL_FIX_ENABLED
          ? (document.documentElement.dataset["scene1"] === "assembling"
              ? 0
              : Math.min(clamp(s3d.heroProgress.get(), 0, 1), clamp(s3d.rawScrollProgress.get(), 0, 1)))
          : Math.max(s3d.heroProgress.get(), s3d.rawScrollProgress.get());
        const gateStart = TUNNEL_FIX_ENABLED ? PORTAL_OPEN_START_FIXED : PORTAL_OPEN_START;
        if (heroP > gateStart) wakeLoopRef.current?.();
      }

      const nextEmerge = pScroll >= 0.008 ? "true" : "false";
      if (sec.dataset["emergeActive"] !== nextEmerge) {
        sec.dataset["emergeActive"] = nextEmerge;
        window.dispatchEvent(new Event("gz:emerge-change"));
      }
      if (pScroll >= 0.008 && document.documentElement.dataset["scene1"] === "assembling") {
        document.documentElement.dataset["scene1"] = "ready";
      }
    };

    let timer: ReturnType<typeof setTimeout> | null = null;
    let roRaf = 0;
    const onResize = (force = false) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        if (roRaf) cancelAnimationFrame(roRaf);
        roRaf = requestAnimationFrame(() => {
          roRaf = 0;
          measureBounds(force);
          measureHeadings();
          syncScroll();
        });
      }, force ? 40 : 150);
    };
    const onViewportResize = () => onResize(false);
    const onDomResize = () => onResize(TUNNEL_FIX_ENABLED);

    measureBounds(true);
    syncScroll();

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onDomResize) : null;
    ro?.observe(sec);
    window.addEventListener("scroll", syncScroll, { passive: true });
    window.addEventListener("resize", onViewportResize, { passive: true });
    window.visualViewport?.addEventListener("resize", onViewportResize, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener("scroll", syncScroll);
      window.removeEventListener("resize", onViewportResize);
      window.visualViewport?.removeEventListener("resize", onViewportResize);
      if (timer) clearTimeout(timer);
      if (roRaf) cancelAnimationFrame(roRaf);
    };
  }, [maxBeatIndex, measureHeadings]);

  // Mount Three.js Floating Tunnel engine + single IntersectionObserver-gated rAF loop
  useEffect(() => {
    const container = webglContainerRef.current;
    const sec = sectionRef.current;
    if (!container || !sec || reduce || webglFailed) return;

    const isMobile =
      window.innerWidth < 768 ||
      (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);

    let engine: FloatingTunnelEngineHandle | null = null;
    try {
      engine = createFloatingTunnelEngine({ container, isMobile, maxBeatIndex });
      engine.setTheme(liveRef.current.darkMode);
      if (galleryUrlsRef.current.length > 0) {
        engine.setGalleryPhotos(galleryUrlsRef.current);
      }
      engineRef.current = engine;
    } catch {
      setWebglFailed(true);
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let prevOpenT = -1;

    const updateDOMAndRender = (now: number) => {
      const stageEl = stickyStageRef.current;
      const ringEl = entryPortalRingRef.current;
      const s3d = scroll3dRef.current;
      const heroActiveNow = Boolean(s3d?.active);
      const heroAssembled =
        typeof document === "undefined" ||
        document.documentElement.dataset["scene1"] !== "assembling";
      const rawHeroP = s3d
        ? TUNNEL_FIX_ENABLED
          ? clamp(s3d.heroProgress.get(), 0, 1)
          : Math.max(s3d.heroProgress.get(), s3d.rawScrollProgress.get())
        : 1;
      const gateStart = TUNNEL_FIX_ENABLED ? PORTAL_OPEN_START_FIXED : PORTAL_OPEN_START;
      const openT = heroActiveNow
        ? heroAssembled && rawHeroP >= gateStart
          ? smoothstep(gateStart, PORTAL_OPEN_END, rawHeroP)
          : 0
        : 1;
      const preSticky = heroActiveNow && window.scrollY < boundsRef.current.top - 0.5;

      const rt = liveRef.current;
      const vw = rt.viewportW;
      const vh = rt.viewportH;

      // Apply circular aperture opening directly from the logo particle burst ring
      if (stageEl) {
        if (!heroActiveNow || openT >= 0.999) {
          if (prevOpenT !== 1) {
            prevOpenT = 1;
            stageEl.style.position = "";
            stageEl.style.top = "";
            stageEl.style.left = "";
            stageEl.style.right = "";
            stageEl.style.width = "";
            stageEl.style.zIndex = "";
            stageEl.style.pointerEvents = "";
            stageEl.style.clipPath = "none";
            stageEl.style.opacity = "1";
            stageEl.style.visibility = "visible";
          }
        } else if (openT <= 0.002) {
          if (prevOpenT !== 0) {
            prevOpenT = 0;
            if (preSticky) {
              stageEl.style.position = "fixed";
              stageEl.style.top = "0";
              stageEl.style.left = "0";
              stageEl.style.right = "0";
              stageEl.style.width = "100%";
              stageEl.style.zIndex = "18";
            } else {
              stageEl.style.position = "";
              stageEl.style.top = "";
              stageEl.style.left = "";
              stageEl.style.right = "";
              stageEl.style.width = "";
              stageEl.style.zIndex = "";
            }
            stageEl.style.pointerEvents = "none";
            stageEl.style.clipPath = "circle(0px at 50% 50%)";
            stageEl.style.opacity = "0";
            stageEl.style.visibility = "hidden";
          }
        } else {
          prevOpenT = openT;
          if (preSticky) {
            stageEl.style.position = "fixed";
            stageEl.style.top = "0";
            stageEl.style.left = "0";
            stageEl.style.right = "0";
            stageEl.style.width = "100%";
            stageEl.style.zIndex = "18";
            stageEl.style.pointerEvents = "none";
          } else {
            stageEl.style.position = "";
            stageEl.style.top = "";
            stageEl.style.left = "";
            stageEl.style.right = "";
            stageEl.style.width = "";
            stageEl.style.zIndex = "";
            stageEl.style.pointerEvents = rawHeroP >= 0.54 ? "" : "none";
          }
          const maxR = Math.hypot(vw * 0.5, vh * 0.5) + 40;
          const radiusPx = Math.max(2, Math.pow(openT, 0.84) * maxR);
          stageEl.style.visibility = "visible";
          stageEl.style.opacity = smoothstep(0.0, 0.08, openT).toFixed(3);
          stageEl.style.clipPath = `circle(${radiusPx.toFixed(1)}px at 50% 50%)`;

          if (ringEl) {
            const ringScale = radiusPx / 74;
            const ringFade = TUNNEL_FIX_ENABLED
              ? heroAssembled && rawHeroP >= gateStart
                ? smoothstep(0.01, 0.16, openT) * (1 - smoothstep(0.84, 0.995, openT))
                : 0
              : smoothstep(0.004, 0.07, openT) * (1 - smoothstep(0.84, 0.995, openT));
            const ringRot = (now * 0.024 + openT * 140) % 360;
            if (ringFade > 0.005) {
              ringEl.style.visibility = "visible";
              ringEl.style.opacity = ringFade.toFixed(3);
              ringEl.style.transform = `translate3d(-50%, -50%, 0) scale(${ringScale.toFixed(4)}) rotate(${ringRot.toFixed(1)}deg)`;
            } else {
              ringEl.style.visibility = "hidden";
              ringEl.style.opacity = "0";
            }
          }
        }
      }

      if (ringEl && (!heroActiveNow || !heroAssembled || rawHeroP < gateStart || openT >= 0.999 || openT <= 0.002)) {
        if (ringEl.style.visibility !== "hidden") {
          ringEl.style.visibility = "hidden";
          ringEl.style.opacity = "0";
        }
      }

      if (!engine || !rt.inView || (heroActiveNow && openT <= 0.002)) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(updateDOMAndRender);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const prevScroll = rt.scrollCurrent;
      rt.scrollCurrent += (rt.scrollTarget - rt.scrollCurrent) * Math.min(1, dt * 8.5);
      const scrollVel = Math.abs(rt.scrollCurrent - prevScroll) / dt;
      const scrollVal = rt.scrollCurrent;

      const swayX = TUNNEL_FIX_ENABLED ? 0 : Math.sin(scrollVal * 0.85 + now * 0.00025) * 0.12;
      const swayY = TUNNEL_FIX_ENABLED ? 0 : Math.cos(scrollVal * 0.6 + now * 0.0002) * 0.09;
      const isDesktop = vw >= 768;

      // A. Chapter Headings (center Z emerge -> dock cleanly to the left side without vertical rise)
      let maxBurnEnergy = 0;
      const dockScale = isDesktop ? 0.25 : 0.29;
      const dockX = isDesktop ? 28 : 16;
      const dockCenterY = isDesktop ? (TUNNEL_FIX_ENABLED ? vh * 0.5 : vh * 0.45) : 96;
      const firstTitleEmerge = smoothstep(0.38, 0.92, openT);
      const firstMetaEmerge = smoothstep(0.46, 0.95, openT);

      for (let i = 0; i < narrative.headings.length; i += 1) {
        const cfg = narrative.headings[i]!;
        const el = headingElRefs.current[i];
        const titleEl = headingTitleRefs.current[i];
        const kicker = headingKickerRefs.current[i];
        const subtitle = headingSubRefs.current[i];
        const cue = headingCueRefs.current[i];
        const sz = headingSizesRef.current[i];
        if (!el || !titleEl || !sz) continue;

        const isFirst = cfg.heroIndex === 0;
        const isLast = cfg.activeUntil >= maxBeatIndex;
        const enterStart = cfg.heroIndex - 0.54;
        const exitEnd = cfg.activeUntil + 0.52;

        if ((isFirst && firstTitleEmerge <= 0.01) || (!isFirst && scrollVal < enterStart) || (!isLast && scrollVal > exitEnd)) {
          if (el.style.visibility !== "hidden") {
            el.style.visibility = "hidden";
            el.style.opacity = "0";
          }
          continue;
        }
        if (el.style.visibility !== "visible") el.style.visibility = "visible";

        const centerStartX = vw * 0.5 - sz.w * 0.5;
        const centerStartY = (TUNNEL_FIX_ENABLED ? vh * 0.5 : vh * 0.46) - sz.h * 0.5;
        const endY = dockCenterY - sz.h * 0.5;

        let curX = centerStartX;
        let curY = centerStartY;
        let curScale = 1;
        let opacity = 1;
        let burn = 0;
        let metaAlpha = 1;

        if (TUNNEL_FIX_ENABLED) {
          if (!isFirst && scrollVal < cfg.heroIndex) {
            const p = clamp((scrollVal - enterStart) / (cfg.heroIndex - enterStart), 0, 1);
            const easeOut = 1 - Math.pow(1 - p, 2.5);
            curScale = 0.6 + easeOut * 0.4;
            // With transform-origin: left center, keep horizontal & vertical center locked at (50vw, 50vh)
            curX = vw * 0.5 - sz.w * curScale * 0.5;
            curY = centerStartY;
            opacity = smoothstep(0.05, 0.58, p);
            burn = Math.sin(p * Math.PI) * Math.pow(1 - p, 0.45);
            metaAlpha = smoothstep(0.28, 0.85, p);
          } else {
            const dockT = smoothstep(cfg.heroIndex, cfg.heroIndex + 0.88, scrollVal);
            curScale = 1 + (dockScale - 1) * dockT;
            curX = centerStartX + (dockX - centerStartX) * dockT;
            curY = isDesktop ? centerStartY : centerStartY + (endY - centerStartY) * dockT;
            opacity =
              EDITORIAL_TYPE_ENABLED && !isDesktop
                ? 1 - smoothstep(0.08, 0.62, dockT)
                : 1 - dockT * 0.12;
            burn = Math.sin(dockT * Math.PI) * 0.85;
            metaAlpha = 1 - smoothstep(cfg.heroIndex, cfg.heroIndex + 0.36, scrollVal);

            if (isFirst && firstTitleEmerge < 0.999) {
              const emergeScale = 0.6 + firstTitleEmerge * 0.4;
              curScale *= emergeScale;
              curX = vw * 0.5 - sz.w * curScale * 0.5;
              opacity *= firstTitleEmerge;
              metaAlpha *= firstMetaEmerge;
            }

            if (!isLast && scrollVal > cfg.activeUntil + 0.14) {
              const exitT = smoothstep(cfg.activeUntil + 0.14, exitEnd, scrollVal);
              curX -= exitT * 24;
              opacity *= 1 - smoothstep(0.15, 0.92, exitT);
              burn = Math.max(burn, Math.sin(exitT * Math.PI) * 0.95);
            }
          }

          maxBurnEnergy = Math.max(maxBurnEnergy, burn * 0.78);
          el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) scale(${curScale.toFixed(4)})`;
          el.style.opacity = clamp(opacity, 0, 1).toFixed(3);
        } else {
          if (!isFirst && scrollVal < cfg.heroIndex) {
            const p = clamp((scrollVal - enterStart) / (cfg.heroIndex - enterStart), 0, 1);
            const easeOut = 1 - Math.pow(1 - p, 2.5);
            curScale = 0.46 + easeOut * 0.54;
            curX = vw * 0.5 - sz.w * curScale * 0.5 + swayX * 20;
            curY = centerStartY + (1 - easeOut) * 32 + swayY * 16;
            opacity = smoothstep(0.05, 0.58, p);
            burn = Math.sin(p * Math.PI) * Math.pow(1 - p, 0.45);
            metaAlpha = smoothstep(0.28, 0.85, p);
          } else {
            const dockT = smoothstep(cfg.heroIndex, cfg.heroIndex + 0.88, scrollVal);
            const floatX = (1 - dockT) * swayX * 22;
            const floatY = (1 - dockT) * (Math.sin(now * 0.0014 + i) * 4.5 + swayY * 18);
            curScale = 1 + (dockScale - 1) * dockT;
            curX = centerStartX + (dockX - centerStartX) * dockT + floatX;
            curY = centerStartY + (endY - centerStartY) * dockT + floatY;
            opacity =
              EDITORIAL_TYPE_ENABLED && !isDesktop
                ? 1 - smoothstep(0.08, 0.62, dockT)
                : 1 - dockT * 0.12;
            burn = Math.sin(dockT * Math.PI) * 0.85;
            metaAlpha = 1 - smoothstep(cfg.heroIndex, cfg.heroIndex + 0.36, scrollVal);

            if (isFirst && firstTitleEmerge < 0.999) {
              const emergeScale = 0.56 + firstTitleEmerge * 0.44;
              curScale *= emergeScale;
              curX = vw * 0.5 - sz.w * curScale * 0.5 + floatX;
              opacity *= firstTitleEmerge;
              metaAlpha *= firstMetaEmerge;
            }

            if (!isLast && scrollVal > cfg.activeUntil + 0.14) {
              const exitT = smoothstep(cfg.activeUntil + 0.14, exitEnd, scrollVal);
              curX -= exitT * 24;
              curY -= exitT * 14;
              opacity *= 1 - smoothstep(0.15, 0.92, exitT);
              burn = Math.max(burn, Math.sin(exitT * Math.PI) * 0.95);
            }
          }

          maxBurnEnergy = Math.max(maxBurnEnergy, burn * 0.78);
          el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0) scale(${curScale.toFixed(4)})`;
          el.style.opacity = clamp(opacity, 0, 1).toFixed(3);
        }

        const metaStr = metaAlpha.toFixed(2);
        if (kicker) kicker.style.opacity = metaStr;
        if (subtitle) subtitle.style.opacity = metaStr;
        if (cue) cue.style.opacity = metaStr;

        const bQuant = Math.round(clamp(burn, 0, 1) * 20) / 20;
        if (bQuant > 0.04) {
          if (sz.lastBurn !== bQuant) {
            sz.lastBurn = bQuant;
            const coreA = Math.min(0.95, bQuant * 0.92).toFixed(2);
            const midA = Math.min(0.84, bQuant * 0.76).toFixed(2);
            titleEl.style.color = rt.darkMode
              ? `rgb(${Math.round(238 + 17 * bQuant)}, ${Math.round(244 - 66 * bQuant)}, ${Math.round(250 - 150 * bQuant)})`
              : `rgb(${Math.round(15 + 176 * bQuant)}, ${Math.round(23 + 64 * bQuant)}, ${Math.round(34 - 10 * bQuant)})`;
            titleEl.style.textShadow = rt.darkMode
              ? `0 0 ${(bQuant * 8).toFixed(1)}px rgba(255, 232, 186, ${coreA}), 0 0 ${(bQuant * 22).toFixed(1)}px rgba(255, 132, 42, ${midA})`
              : `0 0 ${(bQuant * 8).toFixed(1)}px rgba(236, 134, 48, ${coreA}), 0 0 ${(bQuant * 18).toFixed(1)}px rgba(188, 76, 24, ${midA})`;
          }
        } else if (sz.lastBurn !== 0) {
          sz.lastBurn = 0;
          titleEl.style.color = "";
          titleEl.style.textShadow = "";
        }
      }

      // B. Cardless Floating Story & Panel Leader Beats (centered directly inside circular tunnel)
      const desktopClearanceX = vw >= 768 && vw < 1024 ? 24 : 0;
      for (let i = 0; i < narrative.beats.length; i += 1) {
        const beat = narrative.beats[i]!;
        if (beat.kind !== "section" && beat.kind !== "leader") continue;
        const beatEl = beatElRefs.current[i];
        if (!beatEl) continue;

        const inSpan = 0.56;
        const outSpan = 0.52;
        const holdSpan = 0.14;
        const delta = scrollVal - i;
        if (delta < -inSpan || delta > outSpan) {
          if (beatEl.style.visibility !== "hidden") {
            beatEl.style.visibility = "hidden";
            beatEl.style.opacity = "0";
          }
          continue;
        }
        if (beatEl.style.visibility !== "visible") beatEl.style.visibility = "visible";

        let scale = 1;
        let shiftY = 0;
        let opacity = 1;
        let beatBurnPeak = 0;

        if (delta < -holdSpan) {
          const p = clamp(1 + (delta + holdSpan) / (inSpan - holdSpan), 0, 1);
          const easeOut = 1 - Math.pow(1 - p, 2.4);
          scale = (TUNNEL_FIX_ENABLED ? 0.6 : 0.44) + easeOut * (TUNNEL_FIX_ENABLED ? 0.4 : 0.56);
          shiftY = TUNNEL_FIX_ENABLED ? 0 : (1 - easeOut) * 38;
          opacity = smoothstep(0.04, 0.55, p);
        } else if (delta > holdSpan) {
          const p = clamp((delta - holdSpan) / (outSpan - holdSpan), 0, 1);
          const easeIn = Math.pow(p, 1.4);
          scale = 1 + easeIn * (TUNNEL_FIX_ENABLED ? 0.26 : 0.42);
          shiftY = TUNNEL_FIX_ENABLED ? 0 : -easeIn * 22;
          opacity = 1 - smoothstep(0.32, 0.96, p);
        }

        const levY = TUNNEL_FIX_ENABLED ? 0 : Math.sin(now * 0.0013 + i * 1.7) * 4.5 + swayY * 16;
        const levX = (TUNNEL_FIX_ENABLED ? 0 : swayX * 20) + desktopClearanceX;
        beatEl.style.opacity = opacity.toFixed(3);
        beatEl.style.transform = `translate3d(calc(-50% + ${levX.toFixed(1)}px), calc(-50% + ${(shiftY + levY).toFixed(1)}px), 0) scale(${scale.toFixed(4)})`;

        const lines = beatLineMetaRef.current[i] ?? [];
        for (let j = 0; j < lines.length; j += 1) {
          const lState = lines[j]!;
          const stagger = j * 0.085;
          let lineBurn = 0;
          let lineAlpha = 1;
          let lineShiftY = 0;

          if (delta < -holdSpan) {
            const p = clamp(1 + (delta + holdSpan) / (inSpan - holdSpan), 0, 1);
            const pLine = clamp((p - stagger * 0.65) / (1 - stagger * 0.55), 0, 1);
            const reveal = 1 - Math.pow(1 - pLine, 2.2);
            lineAlpha = smoothstep(0.03, 0.52, pLine);
            lineBurn = Math.sin(pLine * Math.PI) * Math.pow(1 - pLine, 0.42);
            lineShiftY = TUNNEL_FIX_ENABLED ? 0 : (1 - reveal) * 14;
          } else if (delta > holdSpan) {
            const p = clamp((delta - holdSpan) / (outSpan - holdSpan), 0, 1);
            const pLine = clamp((p - stagger * 0.55) / (1 - stagger * 0.45), 0, 1);
            const easeOutBurn = Math.pow(pLine, 1.35);
            lineAlpha = 1 - smoothstep(0.32, 0.94, pLine);
            lineBurn = Math.sin(pLine * Math.PI) * 1.15;
            lineShiftY = TUNNEL_FIX_ENABLED ? 0 : -easeOutBurn * 22;
          }

          beatBurnPeak = Math.max(beatBurnPeak, clamp(lineBurn, 0, 1));
          lState.el.style.opacity = lineAlpha.toFixed(3);
          lState.el.style.transform =
            Math.abs(lineShiftY) > 0.1 ? `translate3d(0, ${lineShiftY.toFixed(1)}px, 0)` : "";

          const bQuant = Math.round(clamp(lineBurn, 0, 1.1) * 20) / 20;
          if (bQuant > 0.04) {
            if (lState.lastKey !== bQuant) {
              lState.lastKey = bQuant;
              lState.burning = true;
              const coreA = Math.min(0.96, bQuant * 0.92).toFixed(2);
              const midA = Math.min(0.86, bQuant * 0.78).toFixed(2);
              lState.el.style.color = rt.darkMode
                ? `rgb(${Math.round(238 + Math.min(17, 17 * bQuant))}, ${Math.round(Math.max(150, 244 - 72 * bQuant))}, ${Math.round(Math.max(70, 250 - 158 * bQuant))})`
                : `rgb(${Math.round(Math.min(208, 15 + 178 * bQuant))}, ${Math.round(Math.min(108, 23 + 68 * bQuant))}, ${Math.round(Math.max(18, 34 - 14 * bQuant))})`;
              lState.el.style.textShadow = rt.darkMode
                ? `0 0 ${(bQuant * 7).toFixed(1)}px rgba(255, 238, 198, ${coreA}), 0 0 ${(bQuant * 20).toFixed(1)}px rgba(255, 134, 42, ${midA})`
                : `0 0 ${(bQuant * 7).toFixed(1)}px rgba(242, 138, 48, ${coreA}), 0 0 ${(bQuant * 18).toFixed(1)}px rgba(196, 76, 22, ${midA})`;
            }
          } else if (lState.burning) {
            lState.burning = false;
            lState.lastKey = "";
            lState.el.style.color = "";
            lState.el.style.textShadow = "";
          }
        }
        maxBurnEnergy = Math.max(maxBurnEnergy, beatBurnPeak);
      }

      // C. Portal White Flash -> Reveal Real Retro TV Handoff Stage
      const portalApproach = smoothstep(Math.max(0, portalBeatStart - 1.8), portalBeatStart, scrollVal);
      const portalP = clamp(
        (scrollVal - portalBeatStart) / Math.max(0.1, maxBeatIndex - portalBeatStart),
        0,
        1,
      );

      const pWrap = portalWhiteFlashRef.current;
      const pBurst = portalRadialBurstRef.current;
      const pSheet = portalFlashSheetRef.current;
      const pStreak = portalCrtStreakRef.current;
      if (pWrap && pBurst && pSheet && pStreak) {
        if (portalP > 0.005 && portalP < 0.96) {
          if (pWrap.style.visibility !== "visible") pWrap.style.visibility = "visible";
          pWrap.style.opacity = "1";
          const burstGrow = smoothstep(0.05, 0.68, portalP);
          const burstFade = 1 - smoothstep(0.7, 0.93, portalP);
          const burstScale = 0.08 + Math.pow(burstGrow, 1.55) * 1.45;
          pBurst.style.opacity = (burstGrow * burstFade).toFixed(3);
          pBurst.style.transform = `translate(-50%, -50%) scale(${burstScale.toFixed(3)})`;

          const flashIn = smoothstep(0.32, 0.64, portalP);
          const flashOut = 1 - smoothstep(0.69, 0.92, portalP);
          pSheet.style.opacity = clamp(Math.pow(flashIn, 1.15) * flashOut, 0, 1).toFixed(3);

          const streakWin = smoothstep(0.72, 0.8, portalP) * (1 - smoothstep(0.82, 0.92, portalP));
          const streakX = 0.15 + smoothstep(0.72, 0.91, portalP) * 1.15;
          const streakY = 1 + (1 - smoothstep(0.74, 0.9, portalP)) * 18;
          pStreak.style.opacity = clamp(streakWin * 0.95, 0, 1).toFixed(3);
          pStreak.style.transform = `translate(-50%, -50%) scaleX(${streakX.toFixed(3)}) scaleY(${streakY.toFixed(2)})`;
        } else if (pWrap.style.visibility !== "hidden") {
          pWrap.style.visibility = "hidden";
          pWrap.style.opacity = "0";
          pSheet.style.opacity = "0";
          pBurst.style.opacity = "0";
          pStreak.style.opacity = "0";
        }
      }

      const tvStage = tvHandoffStageRef.current;
      const tvSlot = tvContentSlotRef.current;
      const tvReveal = smoothstep(0.68, 0.88, portalP);
      if (tvStage && tvSlot) {
        if (tvReveal > 0.005) {
          if (tvStage.style.visibility !== "visible") tvStage.style.visibility = "visible";
          tvStage.style.opacity = tvReveal.toFixed(3);
          tvSlot.style.transform = `scale(${(0.95 + tvReveal * 0.05).toFixed(4)})`;
        } else if (tvStage.style.visibility !== "hidden") {
          tvStage.style.visibility = "hidden";
          tvStage.style.opacity = "0";
        }
        const activeNow = portalP >= 0.84;
        if (activeNow !== rt.lastPortalActive) {
          rt.lastPortalActive = activeNow;
          tvStage.classList.toggle("is-active", activeNow);
          setTvLoopActive(activeNow);
        }
      }

      const tvCompletedNow = portalP >= 0.94;
      if (tvCompletedNow && !rt.lastEmittedCompleted) {
        rt.lastEmittedCompleted = true;
        window.dispatchEvent(new CustomEvent("genzone:portalComplete"));
      } else if (portalP < 0.5 && rt.lastEmittedCompleted) {
        rt.lastEmittedCompleted = false;
      }

      const totalBurn = clamp(maxBurnEnergy + Math.min(0.42, scrollVel * 0.2), 0, 1);
      if (burnAmbientRef.current) {
        burnAmbientRef.current.style.opacity = (totalBurn * 0.65 * (1 - portalP)).toFixed(3);
      }

      engine.renderFrame({
        scrollCurrent: scrollVal,
        now,
        dt,
        swayX,
        swayY,
        totalBurnEnergy: totalBurn,
        portalProgress: portalP,
        portalApproach,
        portalEntryOpen: openT,
        isDarkMode: rt.darkMode,
        isMotionPaused: rt.motionPaused,
      });
    };

    const startLoop = () => {
      if (rafId !== 0) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(updateDOMAndRender);
    };
    const stopLoop = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    wakeLoopRef.current = startLoop;

    let prevEngineW = 0;
    let prevEngineH = 0;
    let engineResizeTimer: ReturnType<typeof setTimeout> | null = null;
    const applyEngineResize = (force = false) => {
      const vw = container.clientWidth || window.innerWidth || 1440;
      const rawVh = TUNNEL_FIX_ENABLED
        ? Math.max(1, Math.round(window.visualViewport?.height || container.clientHeight || window.innerHeight || 900))
        : Math.max(1, container.clientHeight || window.innerHeight || 900);
      if (!force && shouldIgnoreMobileResize(prevEngineW, prevEngineH, vw, rawVh)) {
        return;
      }
      prevEngineW = vw;
      prevEngineH = rawVh;
      const vh = TUNNEL_FIX_ENABLED
        ? getHeroStableViewportHeight(1)
        : NATIVE_TOUCH_SCROLL
          ? getStableViewportHeight(1)
          : rawVh;
      liveRef.current.viewportW = vw;
      liveRef.current.viewportH = vh;
      engine?.resize(vw, vh);
    };
    const onResize = () => {
      if (!TUNNEL_FIX_ENABLED) {
        applyEngineResize(false);
        return;
      }
      if (engineResizeTimer) clearTimeout(engineResizeTimer);
      engineResizeTimer = setTimeout(() => {
        engineResizeTimer = null;
        applyEngineResize(false);
      }, 150);
    };
    applyEngineResize(true);

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              liveRef.current.inView = entry.isIntersecting;
              if (entry.isIntersecting) startLoop();
              else stopLoop();
            },
            { threshold: 0, rootMargin: "120% 0px 25% 0px" },
          )
        : null;
    io?.observe(sec);
    if (!io) {
      liveRef.current.inView = true;
      startLoop();
    }

    const themeSync = () => engine?.setTheme(liveRef.current.darkMode);
    const unsubHero = scroll3dRef.current?.heroProgress.on("change", () => {
      if (liveRef.current.inView) startLoop();
    });
    window.addEventListener("resize", onResize, { passive: true });
    window.visualViewport?.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("gz:ft-theme", themeSync);

    return () => {
      wakeLoopRef.current = null;
      stopLoop();
      if (engineResizeTimer) clearTimeout(engineResizeTimer);
      io?.disconnect();
      unsubHero?.();
      window.removeEventListener("resize", onResize);
      window.visualViewport?.removeEventListener("resize", onResize);
      window.removeEventListener("gz:ft-theme", themeSync);
      engine?.dispose();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, [maxBeatIndex, portalBeatStart, narrative, reduce, webglFailed]);

  useEffect(() => {
    if (galleryUrls.length > 0) {
      engineRef.current?.setGalleryPhotos(galleryUrls);
    }
  }, [galleryUrls]);

  if (reduce || webglFailed) {
    return <FloatingTunnelFallback cards={cards} messages={messages} />;
  }

  return (
    <section
      ref={sectionRef}
      id="about"
      aria-label="About GenZone"
      data-scene2-section="true"
      data-scene2-mode="floating-tunnel"
      data-scroll3d-emerge="true"
      data-emerge-active="false"
      className="s2-tunnel-track relative z-[18] w-full scroll-mt-0"
    >
      {/* Screen-reader accessible copy */}
      <div className="sr-only">
        {cards.map((c, idx) => (
          <div key={`sr-${c.id}`}>
            <h2>
              {EDITORIAL_TYPE_ENABLED
                ? `${(c.number || String(idx + 1).padStart(2, "0"))} ${c.title}`
                : `${(c.number || String(idx + 1).padStart(2, "0"))} // ${c.title}`}
            </h2>
            <p>{c.teaser}</p>
            <p>{c.body}</p>
          </div>
        ))}
        {messages.map((m) => (
          <div key={`sr-msg-${m.id}`}>
            <h3>{m.heading}</h3>
            <p>{m.message}</p>
            <p>{m.person_name}{m.person_role ? ` — ${m.person_role}` : ""}</p>
          </div>
        ))}
      </div>

      {/* Luminous circular portal rim hugging the expanding aperture during Hero logo particle burst */}
      <div ref={entryPortalRingRef} className="ft-entry-portal-ring" aria-hidden="true" />

      {/* Pinned sticky 100svh interactive tunnel viewport */}
      <div
        ref={stickyStageRef}
        className={`ft-sticky-stage sticky top-0 w-full overflow-hidden ${TUNNEL_FIX_ENABLED ? "gz-hero-svh" : "gz-vh-100"}`}
      >
        {/* Full-bleed Three.js connected pipe canvas */}
        <div ref={webglContainerRef} className="ft-webgl-container" aria-hidden="true" />

        {/* Subtle Thermal Scroll-Burn Ambient Flare */}
        <div ref={burnAmbientRef} className="ft-burn-ambient-flash" aria-hidden="true" />

        {/* Floating Story Choreography */}
        <div className="ft-story-stage">
          {/* Chapter Hero Headings (center -> shrink to side) */}
          <div className="pointer-events-none absolute inset-0">
            {narrative.headings.map((cfg, idx) => (
              <div
                key={`heading-${cfg.chapter}`}
                ref={(el) => {
                  headingElRefs.current[idx] = el;
                }}
                className="ft-chapter-hero"
                data-chapter-accent={cfg.accentKey}
              >
                <div
                  ref={(el) => {
                    headingKickerRefs.current[idx] = el;
                  }}
                  className={
                    EDITORIAL_TYPE_ENABLED
                      ? "ft-chapter-kicker"
                      : "ft-chapter-kicker font-mono text-[11px] uppercase tracking-[0.26em] text-center sm:text-xs"
                  }
                >
                  {EDITORIAL_TYPE_ENABLED ? (
                    <>
                      <span className="ft-kicker-num" data-chapter-accent={cfg.accentKey}>
                        {cfg.kickerNum}
                      </span>{" "}
                      <span>{cfg.kickerLabel}</span>
                    </>
                  ) : (
                    cfg.kicker
                  )}
                </div>
                <h1
                  ref={(el) => {
                    headingTitleRefs.current[idx] = el;
                  }}
                  className="ft-about-hero-title"
                >
                  {cfg.heading}
                </h1>
                <div
                  ref={(el) => {
                    headingSubRefs.current[idx] = el;
                  }}
                  className={
                    EDITORIAL_TYPE_ENABLED
                      ? "ft-chapter-subtitle"
                      : "ft-chapter-subtitle font-mono text-[10px] uppercase tracking-[0.2em] text-center sm:text-[11px]"
                  }
                >
                  {cfg.subtitle}
                </div>
                {!EDITORIAL_TYPE_ENABLED && cfg.showScrollCue && (
                  <div
                    ref={(el) => {
                      headingCueRefs.current[idx] = el;
                    }}
                    className="ft-chapter-cue flex flex-col items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] sm:text-[11px]"
                  >
                    <span>Scroll or swipe into the tunnel</span>
                    <span className="inline-block h-7 w-px bg-current opacity-40 animate-pulse" />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Cardless Floating Story & Panel Leader Beats */}
          <div className="pointer-events-none absolute inset-0 h-full w-full">
            {narrative.beats.map((beat, idx) => {
              if (beat.kind !== "section" && beat.kind !== "leader") return null;
              return (
                <article
                  key={`beat-${beat.id}-${beat.title}`}
                  ref={(el) => {
                    beatElRefs.current[idx] = el;
                  }}
                  className="ft-story-beat"
                  data-beat-index={idx}
                  data-chapter-accent={beat.accentKey}
                >
                  <div className="relative z-10">
                    {beat.kind === "section" ? (
                      <>
                        {EDITORIAL_TYPE_ENABLED && beat.kickerNum && beat.kickerLabel && (
                          <div className="ft-burn-line ft-beat-kicker">
                            <span className="ft-kicker-num" data-chapter-accent={beat.accentKey}>
                              {beat.kickerNum}
                            </span>{" "}
                            <span>{beat.kickerLabel}</span>
                          </div>
                        )}
                        <h2
                          className={
                            EDITORIAL_TYPE_ENABLED
                              ? "ft-burn-line ft-beat-headline"
                              : "ft-burn-line text-3xl font-semibold leading-[1.06] tracking-[-0.038em] sm:text-5xl"
                          }
                        >
                          {beat.headline}
                        </h2>
                        <p
                          className={
                            EDITORIAL_TYPE_ENABLED
                              ? "ft-burn-line ft-beat-body mt-4 max-w-xl sm:mt-5"
                              : "ft-burn-line mt-4 max-w-xl text-base leading-relaxed sm:mt-5 sm:text-lg"
                          }
                          style={EDITORIAL_TYPE_ENABLED ? undefined : { color: "var(--ft-text-secondary)" }}
                        >
                          {beat.body}
                        </p>
                        {beat.extraCards && beat.extraCards.length > 0 && (
                          <div className="ft-burn-line mt-4 space-y-2 border-t border-white/15 pt-3">
                            {beat.extraCards.map((ec, eIdx) => (
                              <div key={ec.id}>
                                <div
                                  className={
                                    EDITORIAL_TYPE_ENABLED
                                      ? "ft-extra-card-title"
                                      : "font-mono text-[11px] uppercase tracking-[0.14em] opacity-80"
                                  }
                                >
                                  {EDITORIAL_TYPE_ENABLED
                                    ? `${(ec.number || String(5 + eIdx).padStart(2, "0")).trim()} ${ec.title}`
                                    : `${(ec.number || String(5 + eIdx).padStart(2, "0"))} · ${ec.title}`}
                                </div>
                                <p className={EDITORIAL_TYPE_ENABLED ? "ft-beat-body mt-0.5 text-sm" : "mt-0.5 text-sm leading-relaxed opacity-85"}>
                                  {ec.body}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        {beat.roleBadge && (
                          <div
                            className={
                              EDITORIAL_TYPE_ENABLED
                                ? "ft-burn-line ft-leader-role"
                                : "ft-burn-line font-mono text-[10px] uppercase tracking-[0.18em] sm:text-[11px]"
                            }
                            data-chapter-accent={EDITORIAL_TYPE_ENABLED ? beat.accentKey : undefined}
                            style={EDITORIAL_TYPE_ENABLED ? undefined : { color: "var(--ft-text-secondary)" }}
                          >
                            {EDITORIAL_TYPE_ENABLED && beat.counterLabel ? (
                              <>
                                <span>{beat.roleBadge}</span>
                                <span className="ft-leader-counter">{beat.counterLabel}</span>
                              </>
                            ) : (
                              beat.roleBadge
                            )}
                          </div>
                        )}
                        <div className="ft-burn-line mt-4 flex items-start gap-3 sm:mt-5">
                          <span
                            className="ft-beat-quote-mark shrink-0 select-none text-4xl sm:text-5xl"
                            aria-hidden="true"
                          >
                            “
                          </span>
                          <blockquote
                            className={
                              EDITORIAL_TYPE_ENABLED
                                ? "ft-leader-quote"
                                : "text-xl font-medium leading-[1.3] tracking-[-0.025em] sm:text-3xl"
                            }
                          >
                            {beat.quote}
                          </blockquote>
                        </div>
                        <div className="ft-burn-line mt-6 sm:mt-7">
                          <div
                            className={
                              EDITORIAL_TYPE_ENABLED
                                ? "ft-leader-name"
                                : "text-base font-semibold tracking-tight sm:text-lg"
                            }
                          >
                            {beat.attributionName}
                          </div>
                          <div
                            className={
                              EDITORIAL_TYPE_ENABLED
                                ? "ft-leader-attrib mt-0.5"
                                : "mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] sm:text-[11px]"
                            }
                            style={EDITORIAL_TYPE_ENABLED ? undefined : { color: "var(--ft-text-secondary)" }}
                          >
                            {beat.attributionRole}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Portal White-Flash Overlay (Tunnel Exit -> Real Retro TV) */}
        <div ref={portalWhiteFlashRef} className="ft-portal-white-flash" aria-hidden="true">
          <div ref={portalRadialBurstRef} className="ft-portal-radial-burst" />
          <div ref={portalFlashSheetRef} className="ft-portal-flash-sheet" />
          <div ref={portalCrtStreakRef} className="ft-portal-crt-streak" />
        </div>

        {/* Post-Flash Retro Broadcast TV Room */}
        <div ref={tvHandoffStageRef} className="ft-tv-handoff-stage" aria-label="GenZone Broadcast TV">
          {/* Studio background layer matching RetroTVStage mood */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
            <img
              src={tvConfig.studioBackdropUrl}
              alt=""
              draggable={false}
              loading="eager"
              decoding="async"
              className="h-full w-full object-cover object-bottom opacity-80"
            />
            <div className="s2-tv-top-fade" />
            <div className="s2-tv-smoke s2-tv-smoke-1" />
            <div className="s2-tv-smoke s2-tv-smoke-2" />
          </div>

          <div
            ref={tvContentSlotRef}
            className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center px-3 pt-16 pb-6 sm:px-6 sm:pt-20"
          >
            <div className="mb-3 flex flex-col items-center text-center sm:mb-4">
              <h2 className="s2-tv-heading max-w-3xl font-display text-[clamp(1.25rem,3vw,2.25rem)] font-black uppercase leading-[1.02] tracking-tight text-white">
                {tvHeading}
              </h2>
            </div>

            <RetroTVFrame
              variant="neon"
              poweredOn={tvLoopActive}
              isOff={isOff}
              isPaused={isTvPaused}
              onTogglePower={handleTogglePower}
              onTogglePause={handleToggleTvPause}
              onPrevMessage={handlePrevMessage}
              onNextMessage={handleNextMessage}
            >
              <TVBroadcastScreen
                isPoweredOff={isOff}
                isUserPaused={isTvPaused}
                loopActive={tvLoopActive}
                reduceMotion={reduce}
                stepSignal={stepSignal}
              />
            </RetroTVFrame>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3 text-center">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/65 sm:text-[11px]">
                {isOff
                  ? tvConfig.offHint
                  : isTvPaused
                    ? tvConfig.pausedHint
                    : tvConfig.activeHint}
              </p>
              <button
                type="button"
                onClick={() => scrollToBeat(0)}
                className={
                  EDITORIAL_TYPE_ENABLED
                    ? "ft-reenter-btn"
                    : "rounded-full border border-white/20 bg-black/45 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/85 backdrop-blur-sm transition hover:bg-white/15"
                }
              >
                {tvConfig.reenterButtonLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
