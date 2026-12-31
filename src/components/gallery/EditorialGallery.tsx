import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type TouchEvent as ReactTouchEvent,
} from "react";
import { createPortal } from "react-dom";
import { useReducedMotion } from "motion/react";
import type { GalleryAlbum, GalleryPhoto } from "./GalleryShowcase";
import { EDITORIAL_TYPE_ENABLED, TUNNEL_FIX_ENABLED } from "@/components/genzone/scene1/config";
import { useEditorialCopy } from "@/components/genzone/4d-tunnel/editorialCopy";
import { useSiteConfig } from "@/lib/config-context";
import { resolveGalleryEditorialConfig } from "@/lib/siteConfigResolvers";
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
  GALLERY_GATE_CONFIG,
  GALLERY_GATE_ENABLED,
  acquireScrollLock,
  updateGalleryGateTelemetry,
  type GalleryGateTransitionState,
  type ScrollLockHandle,
} from "@/lib/scrollLockManager";
import "./editorialGallery.css";

export interface EditorialDbPhoto {
  id: string;
  caption: string | null;
  category: string | null;
  album_id?: string | null;
  image_url: string;
  thumb_url?: string | null;
  tall: boolean;
}

export interface EditorialDbAlbum {
  id: string;
  name: string;
  heading: string | null;
  sort_order: number;
}

export interface EditorialGalleryProps {
  photos: readonly EditorialDbPhoto[];
  albums: readonly EditorialDbAlbum[];
  label: string;
  heading: string;
}

interface TunnelCardSpec {
  id: string;
  x: number;
  y: number;
  startZ: number;
  rot: number;
  baseW: number;
  baseH: number;
  thumbSrc: string;
  alt: string;
}

interface WallPhotoSpec {
  id: string;
  thumbSrc: string;
  fullSrc: string;
  alt: string;
  caption: string;
  ratio: "portrait" | "square" | "landscape";
}

const HERO_START_Z = 2200;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutQuart(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 4);
}

function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeExpoCubicOut(t: number): number {
  const c = clamp(t, 0, 1);
  const cubic = 1 - Math.pow(1 - c, 3);
  const expo = c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
  return cubic * 0.45 + expo * 0.55;
}

function sanitizeImageUrl(url?: string | null): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed;
  }
  return "";
}

const fallbackCache = new Map<string, string>();
function generateEditorialFallback(seed: number, title: string): string {
  const key = `${seed}-${title}`;
  const cached = fallbackCache.get(key);
  if (cached) return cached;

  const palettes: ReadonlyArray<[string, string, string]> = [
    ["#141e30", "#243b55", "#00e5ff"],
    ["#2b0a3d", "#5e17eb", "#ff4d94"],
    ["#0f2027", "#203a43", "#2c5364"],
    ["#3a1c71", "#d76d77", "#ffaf7b"],
    ["#1d1f21", "#373b41", "#e6c229"],
    ["#0b132b", "#1c2541", "#5bc0be"],
  ];
  const [c1, c2, accent] = palettes[Math.abs(seed) % palettes.length]!;
  const cx = 240 + ((seed * 41) % 140) - 70;
  const cy = 260 + ((seed * 59) % 140) - 70;
  const rawLabel = (title || `GENZONE // ${String(seed + 1).padStart(2, "0")}`)
    .slice(0, 28)
    .replace(/[&<>'"]/g, "");

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 600" width="480" height="600">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>` +
    `</linearGradient></defs>` +
    `<rect width="480" height="600" fill="url(#g)"/>` +
    `<circle cx="${cx}" cy="${cy}" r="115" fill="${accent}" fill-opacity="0.28"/>` +
    `<rect x="24" y="24" width="432" height="552" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2"/>` +
    `<text x="42" y="540" fill="#ffffff" fill-opacity="0.88" font-family="monospace" font-size="18" font-weight="600">${rawLabel}</text>` +
    `</svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  fallbackCache.set(key, url);
  return url;
}

function cloneNewspaperSheetInto(host: HTMLElement | null, source: HTMLElement) {
  if (!host) return;
  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute("data-newspaper-sheet");
  clone.setAttribute("aria-hidden", "true");
  clone.style.margin = "0";
  clone.style.width = "100%";
  clone.style.height = "100%";
  clone.style.maxWidth = "none";
  clone.style.opacity = "1";

  const nodes = clone.querySelectorAll<HTMLElement>(
    "[id], button, a, input, select, textarea, [tabindex], [style], img",
  );
  nodes.forEach((node) => {
    if (node.hasAttribute("id")) node.removeAttribute("id");
    if (node.matches("button, a, input, select, textarea, [tabindex]")) {
      node.setAttribute("tabindex", "-1");
    }
    if (node.style.opacity === "0") {
      node.style.opacity = "1";
      node.style.transform = "none";
    }
    if (node.tagName === "IMG") {
      node.setAttribute("loading", "eager");
    }
  });

  host.replaceChildren(clone);
}

export function EditorialGallery({
  photos,
  albums,
  label,
  heading,
}: EditorialGalleryProps) {
  const reduceMotion = Boolean(useReducedMotion());
  const editorialCopy = useEditorialCopy();
  const siteConfig = useSiteConfig();
  const galleryCfg = resolveGalleryEditorialConfig(siteConfig);
  const tunnelDurationMsRef = useRef(galleryCfg.tunnelDurationMs);
  tunnelDurationMsRef.current = galleryCfg.tunnelDurationMs;
  const [mounted, setMounted] = useState(false);
  const [isMobileView, setIsMobileView] = useState(false);
  const [isFinePointer, setIsFinePointer] = useState(true);

  // Stage 2 & Stage 3 interactive controls
  const [selectedAlbumIdx, setSelectedAlbumIdx] = useState(0);
  const [stage3Open, setStage3Open] = useState(false);
  const [isTilted3D, setIsTilted3D] = useState(false);
  const [wallOpening, setWallOpening] = useState(false);
  const [wallFlat, setWallFlat] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [lightboxFullLoaded, setLightboxFullLoaded] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const stickyStageRef = useRef<HTMLDivElement | null>(null);
  const stage0Ref = useRef<HTMLDivElement | null>(null);
  const newspaperStageRef = useRef<HTMLDivElement | null>(null);
  const seamCrackRef = useRef<HTMLDivElement | null>(null);
  const paperLeftRef = useRef<HTMLDivElement | null>(null);
  const paperRightRef = useRef<HTMLDivElement | null>(null);
  const origLeftHostRef = useRef<HTMLDivElement | null>(null);
  const origRightHostRef = useRef<HTMLDivElement | null>(null);
  const shadeLeftRef = useRef<HTMLDivElement | null>(null);
  const shadeRightRef = useRef<HTMLDivElement | null>(null);
  const ctaBadgeRef = useRef<HTMLDivElement | null>(null);
  const ctaFillRef = useRef<HTMLSpanElement | null>(null);
  const mobileIntentBadgeRef = useRef<HTMLDivElement | null>(null);
  const mobileIntentFillRef = useRef<HTMLSpanElement | null>(null);

  const mobileTopRef = useRef<HTMLDivElement | null>(null);
  const mobileBottomRef = useRef<HTMLDivElement | null>(null);
  const mobileTopAnchorRef = useRef<HTMLDivElement | null>(null);
  const mobileBotAnchorRef = useRef<HTMLDivElement | null>(null);
  const origMobileTopHostRef = useRef<HTMLDivElement | null>(null);
  const origMobileBotHostRef = useRef<HTMLDivElement | null>(null);
  const mobileShadeTopRef = useRef<HTMLDivElement | null>(null);
  const mobileShadeBotRef = useRef<HTMLDivElement | null>(null);
  const mobileSeamGlowRef = useRef<HTMLDivElement | null>(null);

  const stage1FxRef = useRef<HTMLDivElement | null>(null);
  const burstCardRefs = useRef<Array<HTMLDivElement | null>>([]);

  const stage2Ref = useRef<HTMLDivElement | null>(null);
  const stage2HeaderRef = useRef<HTMLDivElement | null>(null);
  const tunnelCardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const heroAnchorRef = useRef<HTMLDivElement | null>(null);
  const heroCueRef = useRef<HTMLDivElement | null>(null);
  const handwrittenRef = useRef<HTMLDivElement | null>(null);
  const exitVeilRef = useRef<HTMLDivElement | null>(null);

  const albumScrollRef = useRef<HTMLDivElement | null>(null);
  const wallFlatTimerRef = useRef<number | null>(null);
  const openerFocusRef = useRef<HTMLElement | null>(null);
  const historyPushedRef = useRef(false);
  const touchSwipeRef = useRef<{ x: number; y: number } | null>(null);

  const runtimeRef = useRef({
    inView: false,
    seqProgress: 0,
    autoSeqActive: false,
    completedFromAbove: false,
    mouseX: 0,
    mouseY: 0,
    smoothMouseX: 0,
    smoothMouseY: 0,
    lastHandwritten: false,
    lastCue: false,
    gateState: "idle" as GalleryGateTransitionState,
    intentPx: 0,
    intentDir: "none" as "none" | "down" | "up",
    intentLastInputAt: 0,
    cooldownEndsAt: 0,
    pendingTargetState: "settled" as "settled" | "idle",
  });
  const gateLockRef = useRef<ScrollLockHandle | null>(null);
  const gateStartForwardRef = useRef<(() => void) | null>(null);
  const gateStartReverseRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setMounted(true);
    const mqMob = window.matchMedia("(max-width: 768px)");
    const mqPtr = window.matchMedia("(hover: hover) and (pointer: fine)");
    const syncMq = () => {
      setIsMobileView(mqMob.matches);
      setIsFinePointer(mqPtr.matches);
    };
    syncMq();
    mqMob.addEventListener("change", syncMq);
    mqPtr.addEventListener("change", syncMq);
    return () => {
      mqMob.removeEventListener("change", syncMq);
      mqPtr.removeEventListener("change", syncMq);
    };
  }, []);

  // Mirror the REAL original newspaper (#events [data-newspaper-sheet]) into Stage 0 split doors
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    let syncTimer: number | null = null;
    let mo: MutationObserver | null = null;
    let roSheet: ResizeObserver | null = null;
    let lastCloneSig = "";
    let lastBoxSig = "";

    const performCloneSync = () => {
      const sheet = document.querySelector<HTMLElement>('[data-newspaper-sheet="true"]');
      const section = document.querySelector<HTMLElement>('[data-newspaper-section="true"]');
      if (!sheet || !section) return;

      const sRect = sheet.getBoundingClientRect();
      const secRect = section.getBoundingClientRect();
      const leftPx = `${Math.round(sRect.left)}px`;
      const widthPx = `${Math.round(sRect.width)}px`;
      const heightPx = `${Math.round(sheet.offsetHeight)}px`;
      const bottomPx = `${Math.max(0, Math.round(secRect.bottom - sRect.bottom))}px`;
      const boxSig = `${leftPx}|${widthPx}|${heightPx}|${bottomPx}`;

      if (boxSig !== lastBoxSig) {
        lastBoxSig = boxSig;
        const targets = isMobileView
          ? [mobileTopAnchorRef.current, mobileBotAnchorRef.current]
          : [newspaperStageRef.current];
        targets.forEach((box) => {
          if (!box) return;
          box.style.left = leftPx;
          box.style.width = widthPx;
          box.style.height = heightPx;
          box.style.bottom = bottomPx;
        });
      }

      const cloneSig = `${isMobileView ? "m" : "d"}|${widthPx}|${heightPx}|${sheet.childElementCount}|${sheet.textContent?.length ?? 0}`;
      if (cloneSig === lastCloneSig) return;
      lastCloneSig = cloneSig;

      if (isMobileView) {
        cloneNewspaperSheetInto(origMobileTopHostRef.current, sheet);
        cloneNewspaperSheetInto(origMobileBotHostRef.current, sheet);
      } else {
        cloneNewspaperSheetInto(origLeftHostRef.current, sheet);
        cloneNewspaperSheetInto(origRightHostRef.current, sheet);
      }
    };

    const scheduleSync = () => {
      if (syncTimer !== null) window.clearTimeout(syncTimer);
      syncTimer = window.setTimeout(() => {
        syncTimer = null;
        performCloneSync();
      }, 120);
    };

    performCloneSync();
    const sheet = document.querySelector<HTMLElement>('[data-newspaper-sheet="true"]');
    const section = document.querySelector<HTMLElement>('[data-newspaper-section="true"]');
    if (sheet && typeof ResizeObserver !== "undefined") {
      roSheet = new ResizeObserver(scheduleSync);
      roSheet.observe(sheet);
    }
    if (section && typeof MutationObserver !== "undefined") {
      mo = new MutationObserver((mutations) => {
        const externalMutation = mutations.some(
          (m) => m.type === "childList" || m.type === "characterData",
        );
        if (externalMutation) scheduleSync();
      });
      mo.observe(section, { childList: true, subtree: true, characterData: true });
    }
    window.addEventListener("resize", scheduleSync, { passive: true });
    if (document.fonts?.ready) {
      document.fonts.ready.then(scheduleSync).catch(() => {});
    }

    return () => {
      if (syncTimer !== null) window.clearTimeout(syncTimer);
      mo?.disconnect();
      roSheet?.disconnect();
      window.removeEventListener("resize", scheduleSync);
      const liveSheet = document.querySelector<HTMLElement>('[data-newspaper-sheet="true"]');
      if (liveSheet) liveSheet.style.opacity = "";
    };
  }, [isMobileView]);

  // Build admin-driven Albums (gallery_albums + gallery) matching Sections.tsx semantics
  const mappedAlbums = useMemo<GalleryAlbum[]>(() => {
    const mapPhoto = (
      p: EditorialDbPhoto,
      fallbackTitle: string,
      fallbackSubtitle?: string | null,
    ): GalleryPhoto => {
      const sub = p.category || fallbackSubtitle || undefined;
      return {
        id: p.id,
        src: p.image_url,
        alt: p.caption || p.category || fallbackTitle,
        title: p.caption || fallbackTitle,
        ...(sub ? { subtitle: sub } : {}),
      };
    };

    const fromAlbums = albums
      .map((alb) => {
        const albumRows = photos.filter((p) => p.album_id === alb.id);
        const explicitCover =
          (alb as EditorialDbAlbum & { cover_image?: string | null; cover_url?: string | null })
            .cover_image ?? (alb as EditorialDbAlbum & { cover_url?: string | null }).cover_url;
        const firstRow = albumRows[0];
        const coverImage = explicitCover || firstRow?.thumb_url || firstRow?.image_url || "";
        if (!coverImage && albumRows.length === 0) return null;
        return {
          id: alb.id,
          title: alb.name,
          coverImage,
          photos: albumRows.map((p) => mapPhoto(p, alb.name, alb.heading)),
        } as GalleryAlbum;
      })
      .filter((a): a is GalleryAlbum => a !== null);

    if (fromAlbums.length > 0) return fromAlbums;

    const fallbackRows = photos.filter((p) => Boolean(p.image_url || p.thumb_url));
    const firstFallback = fallbackRows[0];
    if (firstFallback) {
      return [
        {
          id: "all-memories",
          title: heading || "Wall of Memories",
          coverImage: firstFallback.thumb_url || firstFallback.image_url,
          photos: fallbackRows.map((p) => mapPhoto(p, heading || "Wall of Memories")),
        },
      ];
    }

    return [];
  }, [albums, photos, heading]);

  const safeAlbumIdx =
    mappedAlbums.length > 0 ? clamp(selectedAlbumIdx, 0, mappedAlbums.length - 1) : 0;
  const activeAlbum = mappedAlbums[safeAlbumIdx] ?? null;

  // Lookup full/thumb URL pairs from admin gallery rows
  const photoUrlLookup = useMemo(() => {
    const map = new Map<string, EditorialDbPhoto>();
    photos.forEach((p) => map.set(p.id, p));
    return map;
  }, [photos]);

  const allAdminGalleryItems = useMemo(() => {
    if (photos.length > 0) {
      return photos.map((p, idx) => ({
        id: p.id,
        thumbSrc: sanitizeImageUrl(p.thumb_url || p.image_url) || generateEditorialFallback(idx, p.caption || "GENZONE"),
        fullSrc: sanitizeImageUrl(p.image_url || p.thumb_url) || generateEditorialFallback(idx, p.caption || "GENZONE"),
        alt: p.caption || p.category || `GenZone Memory ${idx + 1}`,
        tall: p.tall,
      }));
    }
    return Array.from({ length: 12 }, (_, idx) => {
      const fb = generateEditorialFallback(idx, `MEMORY ${String(idx + 1).padStart(2, "0")}`);
      return {
        id: `fallback-${idx}`,
        thumbSrc: fb,
        fullSrc: fb,
        alt: `GenZone Memory ${idx + 1}`,
        tall: idx % 3 === 0,
      };
    });
  }, [photos]);

  const burstCardDefs = useMemo(() => {
    const base = isMobileView
      ? [
          { dx: -52, dy: -38, rot: -15, delay: 0.16 },
          { dx: 52, dy: 38, rot: 14, delay: 0.22 },
          { dx: 48, dy: -42, rot: 16, delay: 0.28 },
          { dx: -48, dy: 42, rot: -14, delay: 0.34 },
        ]
      : [
          { dx: -54, dy: -36, rot: -16, delay: 0.14 },
          { dx: 54, dy: 34, rot: 14, delay: 0.19 },
          { dx: 50, dy: -40, rot: 18, delay: 0.24 },
          { dx: -50, dy: 40, rot: -14, delay: 0.29 },
          { dx: -64, dy: 4, rot: -9, delay: 0.33 },
          { dx: 64, dy: -6, rot: 11, delay: 0.37 },
        ];
    return base.map((b, i) => {
      const srcItem = allAdminGalleryItems[i % allAdminGalleryItems.length]!;
      return { ...b, thumbSrc: srcItem.thumbSrc, alt: srcItem.alt, id: `${srcItem.id}-${i}` };
    });
  }, [isMobileView, allAdminGalleryItems]);

  const tunnelSpecs = useMemo<TunnelCardSpec[]>(() => {
    const count = isMobileView ? 18 : 30;
    const goldenAngle = 2.399963229728653;
    const specs: TunnelCardSpec[] = [];

    for (let i = 0; i < count; i += 1) {
      const progress = i / (count - 1);
      const startZ = 220 + progress * 1900;
      const angle = i * goldenAngle + 0.35;
      const minRadius = isMobileView ? 200 : 320;
      const maxRadius = isMobileView ? 440 : 760;
      const radius = minRadius + (((i * 97) % 100) / 100) * (maxRadius - minRadius);
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * (radius * (isMobileView ? 0.9 : 0.68));
      const rot = ((i % 5) - 2) * 2.2;
      const baseW = isMobileView ? 136 + (i % 3) * 24 : 188 + (i % 4) * 32;
      const baseH = i % 2 === 0 ? Math.round(baseW * 1.25) : Math.round(baseW * 0.8);
      const item = allAdminGalleryItems[i % allAdminGalleryItems.length]!;

      specs.push({
        id: `t-${i}-${item.id}`,
        x,
        y,
        startZ,
        rot,
        baseW,
        baseH,
        thumbSrc: item.thumbSrc,
        alt: item.alt,
      });
    }
    return specs;
  }, [isMobileView, allAdminGalleryItems]);

  const activeWallPhotos = useMemo<WallPhotoSpec[]>(() => {
    if (!activeAlbum || activeAlbum.photos.length === 0) {
      return allAdminGalleryItems.map((it, idx) => ({
        id: it.id,
        thumbSrc: it.thumbSrc,
        fullSrc: it.fullSrc,
        alt: it.alt,
        caption: it.alt,
        ratio: it.tall ? "portrait" : idx % 3 === 0 ? "portrait" : idx % 3 === 1 ? "square" : "landscape",
      }));
    }
    return activeAlbum.photos.map((p, idx) => {
      const dbRow = photoUrlLookup.get(p.id);
      const thumbSrc =
        sanitizeImageUrl(dbRow?.thumb_url || dbRow?.image_url || p.src) ||
        generateEditorialFallback(idx, p.title || activeAlbum.title);
      const fullSrc =
        sanitizeImageUrl(dbRow?.image_url || p.src) ||
        generateEditorialFallback(idx, p.title || activeAlbum.title);
      const ratio: WallPhotoSpec["ratio"] = dbRow?.tall
        ? "portrait"
        : idx % 3 === 0
          ? "portrait"
          : idx % 3 === 1
            ? "square"
            : "landscape";
      return {
        id: p.id,
        thumbSrc,
        fullSrc,
        alt: p.alt || p.title || `${activeAlbum.title} ${idx + 1}`,
        caption: p.title || p.alt || "",
        ratio,
      };
    });
  }, [activeAlbum, photoUrlLookup, allAdminGalleryItems]);

  const wallColumns = useMemo(() => {
    const colCount = isMobileView ? 3 : 4;
    const cols: Array<Array<{ photo: WallPhotoSpec; index: number }>> = Array.from(
      { length: colCount },
      () => [],
    );
    activeWallPhotos.forEach((photo, idx) => {
      cols[idx % colCount]!.push({ photo, index: idx });
    });
    return cols;
  }, [activeWallPhotos, isMobileView]);

  const heroCoverUrl = useMemo(() => {
    const raw =
      activeAlbum?.coverImage ||
      activeWallPhotos[0]?.thumbSrc ||
      allAdminGalleryItems[0]?.thumbSrc ||
      "";
    return sanitizeImageUrl(raw) || generateEditorialFallback(0, activeAlbum?.title || "GENZONE");
  }, [activeAlbum, activeWallPhotos, allAdminGalleryItems]);

  const splitTapStartRef = useRef<{ x: number; y: number; moved: boolean }>({
    x: 0,
    y: 0,
    moved: false,
  });

  // Helper: engage and auto-play the 3.5s newspaper-to-album transition if clicked directly
  const triggerEnterGallery = useCallback(() => {
    if (NATIVE_TOUCH_SCROLL && splitTapStartRef.current.moved) {
      splitTapStartRef.current.moved = false;
      return;
    }
    if (GALLERY_GATE_ENABLED && gateStartForwardRef.current) {
      const rt = runtimeRef.current;
      if (rt.gateState === "playing-forward" || rt.gateState === "cooldown") return;
      gateStartForwardRef.current();
      return;
    }
    const track = trackRef.current;
    if (!track || typeof window === "undefined") return;
    const rect = track.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    const vh = NATIVE_TOUCH_SCROLL ? getStableViewportHeight(1) : (window.innerHeight || 900);
    const maxS = Math.max(1, track.offsetHeight - vh);
    const rt = runtimeRef.current;
    rt.completedFromAbove = true;
    rt.autoSeqActive = !reduceMotion;
    if (reduceMotion) rt.seqProgress = 1;
    const targetY = Math.round(top + Math.min(maxS * 0.45, 160));
    if (window.scrollY < top + 12) {
      if (NATIVE_TOUCH_SCROLL) {
        markProgrammaticScrollIntent("gallery:enter");
        registerCancellableSmoothScroll(() => {
          window.scrollTo({ top: window.scrollY, behavior: "instant" as ScrollBehavior });
        });
      }
      window.scrollTo({
        top: targetY,
        behavior: reduceMotion ? "instant" : "smooth",
      });
    }
  }, [reduceMotion]);

  // Stage 3 Unfold Opening Animation
  const playWallOpeningAnimation = useCallback(() => {
    if (wallFlatTimerRef.current !== null) {
      window.clearTimeout(wallFlatTimerRef.current);
      wallFlatTimerRef.current = null;
    }
    setIsTilted3D(false);
    if (albumScrollRef.current) albumScrollRef.current.scrollTop = 0;

    if (reduceMotion) {
      setWallOpening(false);
      setWallFlat(true);
      return;
    }

    setWallFlat(false);
    setWallOpening(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setWallOpening(false);
        wallFlatTimerRef.current = window.setTimeout(() => {
          setWallFlat(true);
        }, 1850);
      });
    });
  }, [reduceMotion]);

  const openStage3 = useCallback(() => {
    if (stage3Open) return;
    if (typeof document !== "undefined") {
      openerFocusRef.current = document.activeElement as HTMLElement | null;
    }
    setStage3Open(true);
    playWallOpeningAnimation();
    if (typeof window !== "undefined" && !historyPushedRef.current) {
      try {
        window.history.pushState({ egGalleryModal: true }, "");
        historyPushedRef.current = true;
      } catch {
        // Ignore history push failure
      }
    }
  }, [stage3Open, playWallOpeningAnimation]);

  const closeStage3 = useCallback(() => {
    setLightboxIdx(null);
    setStage3Open(false);
    setIsTilted3D(false);
    setWallOpening(false);
    setWallFlat(false);
    if (historyPushedRef.current && typeof window !== "undefined") {
      historyPushedRef.current = false;
      try {
        if (window.history.state && (window.history.state as { egGalleryModal?: boolean }).egGalleryModal) {
          window.history.back();
        }
      } catch {
        // Ignore history error
      }
    }
    requestAnimationFrame(() => {
      openerFocusRef.current?.focus({ preventScroll: true });
    });
  }, []);

  // Body Scroll Lock while Stage 3 Overlay is Open + Popstate Back Handler + Esc/Arrow Keys
  useEffect(() => {
    if (!stage3Open || typeof document === "undefined" || typeof window === "undefined") return;

    const scrollbarW = window.innerWidth - document.documentElement.clientWidth;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    document.body.style.overflow = "hidden";
    if (scrollbarW > 0) {
      document.body.style.paddingRight = `${scrollbarW}px`;
    }

    const onPopState = () => {
      historyPushedRef.current = false;
      if (lightboxIdx !== null) {
        setLightboxIdx(null);
      } else {
        setStage3Open(false);
        setIsTilted3D(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (lightboxIdx !== null) {
        if (e.key === "Escape") {
          e.preventDefault();
          setLightboxIdx(null);
        } else if (e.key === "ArrowLeft" && activeWallPhotos.length > 0) {
          e.preventDefault();
          setLightboxIdx((prev) =>
            prev === null ? 0 : (prev - 1 + activeWallPhotos.length) % activeWallPhotos.length,
          );
        } else if (e.key === "ArrowRight" && activeWallPhotos.length > 0) {
          e.preventDefault();
          setLightboxIdx((prev) => (prev === null ? 0 : (prev + 1) % activeWallPhotos.length));
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeStage3();
      }
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [stage3Open, lightboxIdx, activeWallPhotos.length, closeStage3]);

  // Mouse Parallax Listener on Desktop
  useEffect(() => {
    if (!isFinePointer || reduceMotion || typeof window === "undefined") return;
    const onMove = (e: MouseEvent) => {
      const rt = runtimeRef.current;
      rt.mouseX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      rt.mouseY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [isFinePointer, reduceMotion]);

  // Primary Scroll-Linked Original Newspaper Split + 3D Photo Tunnel Projection Loop
  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof window === "undefined") return;

    const bounds = {
      top: 0,
      maxScroll: 1,
      vw: window.innerWidth || 1440,
      vh: window.innerHeight || 900,
      lastW: 0,
      lastH: 0,
    };

    const getOrigSheet = () =>
      document.querySelector<HTMLElement>('[data-newspaper-sheet="true"]');

    const measure = (force = false) => {
      const rawH = TUNNEL_FIX_ENABLED
        ? (window.visualViewport?.height || window.innerHeight || 900)
        : (window.innerHeight || 900);
      const nextW = document.documentElement.clientWidth || window.innerWidth || 1440;
      if (!force && shouldIgnoreMobileResize(bounds.lastW, bounds.lastH, nextW, rawH)) {
        return;
      }
      const isTouchMob = NATIVE_TOUCH_SCROLL ? isMobileTouchViewport() : nextW < 768 || !isFinePointer;
      // Ignore Android/iOS URL-bar height changes (< 120px) during scroll
      if (
        !force &&
        !NATIVE_TOUCH_SCROLL &&
        isTouchMob &&
        bounds.lastW > 0 &&
        Math.abs(nextW - bounds.lastW) <= 2 &&
        Math.abs(rawH - bounds.lastH) < 120
      ) {
        return;
      }
      const r = track.getBoundingClientRect();
      const stableH = TUNNEL_FIX_ENABLED
        ? getHeroStableViewportHeight(1)
        : NATIVE_TOUCH_SCROLL
          ? getStableViewportHeight(1)
          : force || !isTouchMob || Math.abs(nextW - bounds.lastW) > 2
            ? rawH
            : Math.max(bounds.lastH, rawH);
      bounds.top = r.top + window.scrollY;
      bounds.vh = stableH;
      bounds.vw = nextW;
      bounds.lastW = nextW;
      bounds.lastH = NATIVE_TOUCH_SCROLL ? rawH : stableH;
      bounds.maxScroll = Math.max(1, track.offsetHeight - stableH);

      if (stickyStageRef.current) {
        const navEl = document.querySelector<HTMLElement>('nav[aria-label="Primary navigation"]');
        const logoEl = document.querySelector<HTMLElement>(
          'a[aria-label$=" home"], button[aria-label$=" home"], header a[href="#hero"]',
        );
        const navBottom = navEl ? navEl.getBoundingClientRect().bottom : 0;
        const logoBottom = logoEl ? logoEl.getBoundingClientRect().bottom : 0;
        const fallbackBottom = nextW >= 768 ? 74 : 58;
        const navClearPx = Math.ceil(Math.max(navBottom, logoBottom, fallbackBottom) + 16);
        stickyStageRef.current.style.setProperty("--eg-nav-clear", `${navClearPx}px`);
        if (heroAnchorRef.current) {
          const headerH = stage2HeaderRef.current?.offsetHeight || 22;
          const anchorHMeasured = heroAnchorRef.current.offsetHeight || 420;
          const safeGapAboveHeading = 16;
          const minHeroCenter = navClearPx + headerH + safeGapAboveHeading + Math.ceil(anchorHMeasured * 0.5);
          const remainingMid = navClearPx + headerH + Math.round((stableH - navClearPx - headerH) * 0.5);
          const heroCenter = Math.max(remainingMid, minHeroCenter);
          const maxHeroCenter = Math.max(minHeroCenter, stableH - Math.ceil(anchorHMeasured * 0.5) - 16);
          const clampedCenter = Math.min(heroCenter, maxHeroCenter);
          heroAnchorRef.current.style.top = `${Math.max(minHeroCenter, clampedCenter)}px`;
        }
      } else if (heroAnchorRef.current?.style.top) {
        heroAnchorRef.current.style.top = "";
      }

      if (TUNNEL_FIX_ENABLED && heroAnchorRef.current) {
        const anchorH = heroAnchorRef.current.offsetHeight || 380;
        const heroTopPx = EDITORIAL_TYPE_ENABLED
          ? parseFloat(heroAnchorRef.current.style.top) || stableH * 0.53
          : stableH * 0.53;
        const anchorBottomInStage = heroTopPx + anchorH * 0.5;
        const trailingApron = Math.max(0, stableH - anchorBottomInStage);
        const pullPx = clamp(Math.round(trailingApron - 24), 0, Math.round(stableH * 0.48));
        track.style.marginBottom = `-${pullPx}px`;
      } else if (!TUNNEL_FIX_ENABLED && track.style.marginBottom) {
        track.style.marginBottom = "";
      }

      const sheet = getOrigSheet();
      const section = document.querySelector<HTMLElement>('[data-newspaper-section="true"]');
      if (sheet && section) {
        const sRect = sheet.getBoundingClientRect();
        const secRect = section.getBoundingClientRect();
        const leftPx = `${Math.round(sRect.left)}px`;
        const widthPx = `${Math.round(sRect.width)}px`;
        const heightPx = `${Math.round(sheet.offsetHeight)}px`;
        const bottomPx = `${Math.max(0, Math.round(secRect.bottom - sRect.bottom))}px`;
        const targets = isMobileView
          ? [mobileTopAnchorRef.current, mobileBotAnchorRef.current]
          : [newspaperStageRef.current];
        targets.forEach((box) => {
          if (!box) return;
          box.style.left = leftPx;
          box.style.width = widthPx;
          box.style.height = heightPx;
          box.style.bottom = bottomPx;
        });
      }
    };

    const getActiveThreshold = (isTouch: boolean) =>
      isTouch
        ? GALLERY_GATE_CONFIG.INTENT_THRESHOLD_TOUCH_PX
        : GALLERY_GATE_CONFIG.INTENT_THRESHOLD_PX;

    let cooldownTimer: number | null = null;
    let intentResetTimer: number | null = null;
    let edgeListenersAttached = false;
    let lastTouchY: number | null = null;
    let activeEdgeDir: "none" | "down" | "up" = "none";
    let paintSettledFrame: ((now: number) => void) | null = null;
    let rafStarter: (() => void) | null = null;

    const pushGateDomAndTelemetry = (thrOverride?: number) => {
      const rt = runtimeRef.current;
      const thr = thrOverride ?? getActiveThreshold(isMobileTouchViewport());
      const ratio = Math.min(1, Math.max(0, rt.intentPx / Math.max(1, thr)));

      updateGalleryGateTelemetry({
        transitionState: rt.gateState,
        intentPx: rt.intentPx,
        intentThresholdPx: thr,
        intentDir: rt.intentDir,
        cooldownEndsAt: rt.cooldownEndsAt,
      });

      track.dataset["galleryGateState"] = rt.gateState;
      track.dataset["galleryIntent"] = String(Math.round(rt.intentPx));
      track.dataset["galleryLocked"] = gateLockRef.current ? "true" : "false";
      track.dataset["galleryCooldown"] = String(
        Math.max(0, Math.round(rt.cooldownEndsAt - performance.now())),
      );

      if (ctaFillRef.current) {
        const downRatio = rt.intentDir === "down" ? ratio : 0;
        ctaFillRef.current.style.transform = `scaleX(${downRatio.toFixed(4)})`;
        ctaFillRef.current.style.opacity = downRatio > 0.01 ? "1" : "0";
      }
      if (ctaBadgeRef.current) {
        ctaBadgeRef.current.style.setProperty(
          "--eg-intent",
          (rt.intentDir === "down" ? ratio : 0).toFixed(4),
        );
      }
      if (mobileIntentFillRef.current && mobileIntentBadgeRef.current) {
        const showMob = ratio > 0.02 && (rt.gateState === "armed-down" || rt.gateState === "armed-up");
        mobileIntentBadgeRef.current.style.opacity = showMob ? "1" : "0";
        mobileIntentFillRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
    };

    const resetIntent = () => {
      if (intentResetTimer !== null) {
        window.clearTimeout(intentResetTimer);
        intentResetTimer = null;
      }
      const rt = runtimeRef.current;
      if (rt.intentPx !== 0 || rt.intentDir !== "none") {
        rt.intentPx = 0;
        rt.intentDir = "none";
        pushGateDomAndTelemetry();
      }
    };

    const releaseGateLock = () => {
      if (cooldownTimer !== null) {
        window.clearTimeout(cooldownTimer);
        cooldownTimer = null;
      }
      const handle = gateLockRef.current;
      gateLockRef.current = null;
      handle?.release();
      runtimeRef.current.cooldownEndsAt = 0;
    };

    const finishTransitionTo = (targetState: "settled" | "idle") => {
      const rt = runtimeRef.current;
      rt.autoSeqActive = false;
      if (targetState === "settled") {
        rt.completedFromAbove = true;
        rt.seqProgress = 1;
      } else {
        rt.completedFromAbove = false;
        rt.seqProgress = 0;
        rt.lastHandwritten = false;
        rt.lastCue = false;
        handwrittenRef.current?.classList.remove("revealed");
        heroCueRef.current?.classList.remove("visible");
      }
      rt.gateState = targetState;
      releaseGateLock();
      if (rt.gateState === "settled" || rt.gateState === "idle") {
        // Re-measure heading clearance after settle in case fonts/layout shifted
        measure(true);
      }
      resetIntent();
      syncStickyEngagement();
      paintSettledFrame?.(performance.now());
      syncEdgeListeners();
    };

    const beginCooldown = (targetState: "settled" | "idle") => {
      const rt = runtimeRef.current;
      rt.autoSeqActive = false;
      rt.pendingTargetState = targetState;
      rt.gateState = "cooldown";
      rt.cooldownEndsAt = performance.now() + GALLERY_GATE_CONFIG.COOLDOWN_MS;
      resetIntent();
      pushGateDomAndTelemetry();

      if (cooldownTimer !== null) window.clearTimeout(cooldownTimer);
      cooldownTimer = window.setTimeout(() => {
        cooldownTimer = null;
        finishTransitionTo(targetState);
      }, GALLERY_GATE_CONFIG.COOLDOWN_MS);
    };

    const startForwardTransition = () => {
      const rt = runtimeRef.current;
      if (rt.gateState === "playing-forward" || rt.gateState === "cooldown") return;
      detachEdgeListeners();
      resetIntent();
      rt.completedFromAbove = true;
      rt.pendingTargetState = "settled";
      rt.gateState = "playing-forward";
      rt.lastHandwritten = false;
      rt.lastCue = false;
      handwrittenRef.current?.classList.remove("revealed");
      heroCueRef.current?.classList.remove("visible");

      const animDurMs = reduceMotion
        ? GALLERY_GATE_CONFIG.REDUCED_MOTION_MS
        : Math.max(1000, tunnelDurationMsRef.current || 3500);
      const maxLockMs =
        animDurMs + GALLERY_GATE_CONFIG.COOLDOWN_MS + GALLERY_GATE_CONFIG.FAILSAFE_EXTRA_MS;

      releaseGateLock();
      gateLockRef.current = acquireScrollLock("gallery-forward", maxLockMs, () => {
        finishTransitionTo("settled");
      });

      rt.autoSeqActive = true;
      rt.seqProgress = Math.max(rt.seqProgress, 0.005);
      syncStickyEngagement();
      pushGateDomAndTelemetry();
      rafStarter?.();
    };

    const startReverseTransition = () => {
      const rt = runtimeRef.current;
      if (rt.gateState === "playing-reverse" || rt.gateState === "cooldown") return;
      detachEdgeListeners();
      resetIntent();
      rt.pendingTargetState = "idle";
      rt.gateState = "playing-reverse";

      const animDurMs = reduceMotion
        ? GALLERY_GATE_CONFIG.REDUCED_MOTION_MS
        : Math.max(1000, Math.round((tunnelDurationMsRef.current || 3500) * 0.65));
      const maxLockMs =
        animDurMs + GALLERY_GATE_CONFIG.COOLDOWN_MS + GALLERY_GATE_CONFIG.FAILSAFE_EXTRA_MS;

      releaseGateLock();
      gateLockRef.current = acquireScrollLock("gallery-reverse", maxLockMs, () => {
        finishTransitionTo("idle");
      });

      rt.autoSeqActive = true;
      rt.seqProgress = Math.min(rt.seqProgress, 0.995);
      syncStickyEngagement();
      pushGateDomAndTelemetry();
      rafStarter?.();
    };

    gateStartForwardRef.current = startForwardTransition;
    gateStartReverseRef.current = startReverseTransition;

    const normalizeWheelDelta = (e: WheelEvent): number => {
      if (e.deltaMode === 1) return e.deltaY * 16;
      if (e.deltaMode === 2) return e.deltaY * (bounds.vh || window.innerHeight || 900);
      return e.deltaY;
    };

    const feedIntentDelta = (deltaPx: number, dir: "down" | "up", isTouch: boolean): boolean => {
      const rt = runtimeRef.current;
      const thr = getActiveThreshold(isTouch);
      const now = performance.now();

      // Clear stale intent if paused longer than INTENT_RESET_MS
      if (rt.intentLastInputAt > 0 && now - rt.intentLastInputAt > GALLERY_GATE_CONFIG.INTENT_RESET_MS) {
        rt.intentPx = 0;
        rt.intentDir = "none";
      }

      if (rt.intentDir !== dir) {
        rt.intentPx = 0;
        rt.intentDir = dir;
      }

      rt.intentLastInputAt = now;
      rt.intentPx = Math.min(thr * 1.25, rt.intentPx + Math.abs(deltaPx));
      if (intentResetTimer !== null) window.clearTimeout(intentResetTimer);
      intentResetTimer = window.setTimeout(() => {
        intentResetTimer = null;
        if (!runtimeRef.current.autoSeqActive && runtimeRef.current.gateState !== "cooldown") {
          resetIntent();
        }
      }, GALLERY_GATE_CONFIG.INTENT_RESET_MS);
      pushGateDomAndTelemetry(thr);

      if (rt.intentPx >= thr) {
        if (dir === "down") startForwardTransition();
        else startReverseTransition();
        return true;
      }
      start();
      return false;
    };

    const onEdgeWheel = (e: WheelEvent) => {
      if (!GALLERY_GATE_ENABLED || stage3Open || gateLockRef.current) return;
      const dy = normalizeWheelDelta(e);
      if (Math.abs(dy) < 0.5) return;
      const rt = runtimeRef.current;

      if (activeEdgeDir === "down") {
        if (dy > 0) {
          if (e.cancelable) e.preventDefault();
          feedIntentDelta(dy, "down", false);
        } else if (dy < 0 && rt.intentPx > 0) {
          // Upward wheel reduces accumulator; once 0, normal upward scroll proceeds
          rt.intentPx = Math.max(0, rt.intentPx + dy);
          if (rt.intentPx === 0) rt.intentDir = "none";
          pushGateDomAndTelemetry();
        }
      } else if (activeEdgeDir === "up") {
        if (dy < 0) {
          if (e.cancelable) e.preventDefault();
          feedIntentDelta(Math.abs(dy), "up", false);
        } else if (dy > 0 && rt.intentPx > 0) {
          rt.intentPx = Math.max(0, rt.intentPx - dy);
          if (rt.intentPx === 0) rt.intentDir = "none";
          pushGateDomAndTelemetry();
        }
      }
    };

    const onEdgeTouchStart = (e: TouchEvent) => {
      lastTouchY = e.touches[0]?.clientY ?? null;
    };

    const onEdgeTouchMove = (e: TouchEvent) => {
      if (!GALLERY_GATE_ENABLED || stage3Open || gateLockRef.current) return;
      const curY = e.touches[0]?.clientY;
      if (curY === undefined) return;
      if (lastTouchY === null) {
        lastTouchY = curY;
        return;
      }
      const fingerMoveUp = lastTouchY - curY; // > 0 means scroll down
      lastTouchY = curY;
      if (Math.abs(fingerMoveUp) < 0.5) return;
      const rt = runtimeRef.current;

      if (activeEdgeDir === "down") {
        if (fingerMoveUp > 0) {
          if (e.cancelable) e.preventDefault();
          feedIntentDelta(fingerMoveUp, "down", true);
        } else if (rt.intentPx > 0) {
          rt.intentPx = Math.max(0, rt.intentPx + fingerMoveUp);
          if (rt.intentPx === 0) rt.intentDir = "none";
          pushGateDomAndTelemetry();
        }
      } else if (activeEdgeDir === "up") {
        if (fingerMoveUp < 0) {
          if (e.cancelable) e.preventDefault();
          feedIntentDelta(Math.abs(fingerMoveUp), "up", true);
        } else if (rt.intentPx > 0) {
          rt.intentPx = Math.max(0, rt.intentPx - fingerMoveUp);
          if (rt.intentPx === 0) rt.intentDir = "none";
          pushGateDomAndTelemetry();
        }
      }
    };

    const onEdgeTouchEnd = () => {
      lastTouchY = null;
    };

    const onEdgeKeyDown = (e: KeyboardEvent) => {
      if (!GALLERY_GATE_ENABLED || stage3Open || gateLockRef.current) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tgt = e.target;
      if (tgt instanceof Element && tgt.closest('input, textarea, select, [contenteditable="true"]')) {
        return;
      }

      if (activeEdgeDir === "down") {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          feedIntentDelta(GALLERY_GATE_CONFIG.KEY_ARROW_STEP_PX, "down", false);
        } else if (e.key === "PageDown" || e.key === " ") {
          e.preventDefault();
          feedIntentDelta(GALLERY_GATE_CONFIG.KEY_PAGE_STEP_PX, "down", false);
        } else if (e.key === "ArrowUp" || e.key === "PageUp") {
          resetIntent();
        }
      } else if (activeEdgeDir === "up") {
        if (e.key === "ArrowUp") {
          e.preventDefault();
          feedIntentDelta(GALLERY_GATE_CONFIG.KEY_ARROW_STEP_PX, "up", false);
        } else if (e.key === "PageUp") {
          e.preventDefault();
          feedIntentDelta(GALLERY_GATE_CONFIG.KEY_PAGE_STEP_PX, "up", false);
        } else if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === " ") {
          resetIntent();
        }
      }
    };

    function attachEdgeListeners(dir: "down" | "up") {
      if (edgeListenersAttached && activeEdgeDir === dir) return;
      activeEdgeDir = dir;
      if (edgeListenersAttached) return;
      edgeListenersAttached = true;
      window.addEventListener("wheel", onEdgeWheel, { passive: false });
      window.addEventListener("touchstart", onEdgeTouchStart, { passive: true });
      window.addEventListener("touchmove", onEdgeTouchMove, { passive: false });
      window.addEventListener("touchend", onEdgeTouchEnd, { passive: true });
      window.addEventListener("touchcancel", onEdgeTouchEnd, { passive: true });
      window.addEventListener("keydown", onEdgeKeyDown);
    }

    function detachEdgeListeners() {
      activeEdgeDir = "none";
      lastTouchY = null;
      if (!edgeListenersAttached) return;
      edgeListenersAttached = false;
      window.removeEventListener("wheel", onEdgeWheel);
      window.removeEventListener("touchstart", onEdgeTouchStart);
      window.removeEventListener("touchmove", onEdgeTouchMove);
      window.removeEventListener("touchend", onEdgeTouchEnd);
      window.removeEventListener("touchcancel", onEdgeTouchEnd);
      window.removeEventListener("keydown", onEdgeKeyDown);
    }

    function syncEdgeListeners() {
      if (!GALLERY_GATE_ENABLED || stage3Open) {
        detachEdgeListeners();
        return;
      }
      const rt = runtimeRef.current;
      if (rt.gateState === "playing-forward" || rt.gateState === "playing-reverse" || rt.gateState === "cooldown") {
        detachEdgeListeners();
        return;
      }
      const y = window.scrollY;
      const atNewspaperBottom = y >= bounds.top - 18 && y <= bounds.top + 60;
      const atGalleryTop = y >= bounds.top - 32 && y <= bounds.top + 60;

      if (rt.gateState === "idle" || rt.gateState === "armed-down") {
        if (atNewspaperBottom) {
          rt.gateState = "armed-down";
          attachEdgeListeners("down");
        } else {
          rt.gateState = "idle";
          detachEdgeListeners();
          resetIntent();
        }
        pushGateDomAndTelemetry();
      } else if (rt.gateState === "settled" || rt.gateState === "armed-up") {
        if (y < bounds.top - 32) {
          // Scrolled back above the gallery top -> reset cleanly to idle so newspaper shows & replays next pass
          rt.gateState = "idle";
          rt.completedFromAbove = false;
          rt.seqProgress = 0;
          rt.lastHandwritten = false;
          rt.lastCue = false;
          handwrittenRef.current?.classList.remove("revealed");
          heroCueRef.current?.classList.remove("visible");
          detachEdgeListeners();
          resetIntent();
        } else if (atGalleryTop) {
          rt.gateState = "armed-up";
          attachEdgeListeners("up");
        } else {
          rt.gateState = "settled";
          detachEdgeListeners();
          resetIntent();
        }
        pushGateDomAndTelemetry();
      }
    }

    const syncStickyEngagement = () => {
      const y = window.scrollY;
      const rt = runtimeRef.current;
      const gateShowingOverlay =
        GALLERY_GATE_ENABLED &&
        (rt.gateState === "playing-forward" ||
          rt.gateState === "playing-reverse" ||
          rt.gateState === "cooldown" ||
          rt.gateState === "settled" ||
          rt.gateState === "armed-up");
      const engagedAbove = gateShowingOverlay || y >= bounds.top - 1;
      const pastGalleryStage = !gateShowingOverlay && y > bounds.top + bounds.maxScroll + bounds.vh + 40;
      const visibleOnScreen =
        engagedAbove && (!pastGalleryStage || rt.gateState === "playing-forward" || rt.gateState === "cooldown");
      const interactiveZone = engagedAbove && (gateShowingOverlay || y <= bounds.top + bounds.maxScroll + 20);

      if (stickyStageRef.current) {
        stickyStageRef.current.style.visibility = visibleOnScreen ? "visible" : "hidden";
        stickyStageRef.current.style.pointerEvents = interactiveZone ? "auto" : "none";
      }
      const origSheet = getOrigSheet();
      if (origSheet) {
        origSheet.style.opacity = engagedAbove ? "0" : "1";
        origSheet.style.pointerEvents = engagedAbove ? "none" : "";
      }
      if (stage0Ref.current && stage0Ref.current.style.transform) {
        stage0Ref.current.style.transform = "";
      }
    };

    const syncScroll = () => {
      const rt = runtimeRef.current;
      const y = window.scrollY;

      if (GALLERY_GATE_ENABLED) {
        // While playing or in cooldown, keep the animation uninterrupted!
        if (rt.gateState === "playing-forward" || rt.gateState === "playing-reverse" || rt.gateState === "cooldown") {
          syncStickyEngagement();
          return;
        }
        // If someone jumped directly deep past the gallery (e.g. nav click to #panel/#feedback)
        const pastBottomY = bounds.top + bounds.maxScroll + 40;
        if (y > pastBottomY && rt.gateState !== "settled" && rt.gateState !== "armed-up") {
          rt.autoSeqActive = false;
          rt.completedFromAbove = true;
          rt.seqProgress = 1;
          rt.gateState = "settled";
          detachEdgeListeners();
          resetIntent();
        } else if (
          !stage3Open &&
          bounds.maxScroll > 10 &&
          (rt.gateState === "idle" || rt.gateState === "armed-down") &&
          y > bounds.top + 60 &&
          y <= pastBottomY
        ) {
          // A fast wheel/trackpad/touch flick crossed past the 60px edge arming window:
          // lock & play the full split + 3D tunnel animation instead of skipping it silently.
          startForwardTransition();
        } else {
          syncEdgeListeners();
        }
      } else {
        const triggerEnterY = bounds.top + 8;
        const resetTopY = bounds.top - 14;
        const pastBottomY = bounds.top + bounds.maxScroll + 24;

        if (y < resetTopY) {
          rt.autoSeqActive = false;
          rt.completedFromAbove = false;
          rt.seqProgress = 0;
          rt.lastHandwritten = false;
          rt.lastCue = false;
          handwrittenRef.current?.classList.remove("revealed");
          heroCueRef.current?.classList.remove("visible");
        } else if (y > pastBottomY) {
          rt.autoSeqActive = false;
          rt.completedFromAbove = true;
          rt.seqProgress = 1;
        } else if (y >= triggerEnterY && !rt.completedFromAbove) {
          rt.completedFromAbove = true;
          if (reduceMotion) {
            rt.autoSeqActive = false;
            rt.seqProgress = 1;
          } else {
            rt.autoSeqActive = true;
            rt.seqProgress = Math.max(rt.seqProgress, 0.005);
            rt.lastHandwritten = false;
            rt.lastCue = false;
            handwrittenRef.current?.classList.remove("revealed");
            heroCueRef.current?.classList.remove("visible");
          }
        }
      }

      syncStickyEngagement();

      if (!TUNNEL_FIX_ENABLED) {
        const overscroll = Math.max(0, y - (bounds.top + bounds.maxScroll));
        const exitRatio = clamp(overscroll / Math.max(120, bounds.vh * 0.42), 0, 1);
        if (overscroll > 4 && stage2HeaderRef.current) {
          const quickExit = clamp(1 - overscroll / 110, 0, 1);
          stage2HeaderRef.current.style.opacity = quickExit.toFixed(3);
        }
        if (exitVeilRef.current) {
          exitVeilRef.current.style.opacity = exitRatio.toFixed(3);
        }
      } else if (exitVeilRef.current) {
        exitVeilRef.current.style.opacity = "0";
      }

      if (TUNNEL_FIX_ENABLED && !stage3Open && !rt.autoSeqActive && rt.seqProgress >= 0.995) {
        paintSettledFrame?.(performance.now());
      }
    };

    measure(true);
    syncScroll();

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number, fromRaf = true) => {
      const rtCheck = runtimeRef.current;
      if (fromRaf) {
        if (!rtCheck.inView && !rtCheck.autoSeqActive && rtCheck.gateState !== "cooldown") {
          rafId = 0;
          return;
        }
        rafId = requestAnimationFrame(frame);
      }
      if (stage3Open) return;

      const dt = Math.min(50, Math.max(1, now - lastTs));
      lastTs = now;

      const rt = runtimeRef.current;

      if (GALLERY_GATE_ENABLED) {
        // Exponential decay (only after brief 90ms grace so active scrolling accumulates cleanly) & hard idle reset
        if (rt.intentPx > 0 && !rt.autoSeqActive && rt.gateState !== "cooldown") {
          const idleMs = now - rt.intentLastInputAt;
          if (idleMs >= GALLERY_GATE_CONFIG.INTENT_RESET_MS) {
            rt.intentPx = 0;
            rt.intentDir = "none";
            pushGateDomAndTelemetry();
          } else if (idleMs > 90) {
            rt.intentPx *= Math.exp(-dt / GALLERY_GATE_CONFIG.INTENT_DECAY_TAU_MS);
            if (rt.intentPx < 1) {
              rt.intentPx = 0;
              rt.intentDir = "none";
            }
            pushGateDomAndTelemetry();
          }
        } else if (rt.gateState === "cooldown") {
          pushGateDomAndTelemetry();
        }

        if (rt.autoSeqActive) {
          try {
            const forwardDur = reduceMotion
              ? GALLERY_GATE_CONFIG.REDUCED_MOTION_MS
              : Math.max(1000, tunnelDurationMsRef.current || 3500);
            const reverseDur = reduceMotion
              ? GALLERY_GATE_CONFIG.REDUCED_MOTION_MS
              : Math.max(1000, Math.round(forwardDur * 0.65));

            if (rt.gateState === "playing-forward") {
              rt.seqProgress = Math.min(1, rt.seqProgress + dt / forwardDur);
              if (rt.seqProgress >= 1) {
                beginCooldown("settled");
              }
            } else if (rt.gateState === "playing-reverse") {
              rt.seqProgress = Math.max(0, rt.seqProgress - dt / reverseDur);
              if (rt.seqProgress <= 0) {
                beginCooldown("idle");
              }
            } else {
              rt.autoSeqActive = false;
            }
          } catch {
            finishTransitionTo(rt.gateState === "playing-reverse" ? "idle" : "settled");
          }
        }
      } else if (rt.autoSeqActive) {
        const durMs = Math.max(1000, tunnelDurationMsRef.current || 3500);
        rt.seqProgress = Math.min(1, rt.seqProgress + dt / durMs);
        if (rt.seqProgress >= 1) {
          rt.autoSeqActive = false;
        }
      }
      const p = rt.seqProgress;

      syncStickyEngagement();

      // 1) Original Newspaper Split Window: p = 0.00 -> 0.34
      const splitP = clamp(p / 0.34, 0, 1);
      const s0 = stage0Ref.current;
      const fx = stage1FxRef.current;
      const s2 = stage2Ref.current;

      if (s0) {
        if (splitP >= 0.995) {
          if (!s0.classList.contains("is-hidden")) s0.classList.add("is-hidden");
        } else {
          if (s0.classList.contains("is-hidden")) s0.classList.remove("is-hidden");
          if (reduceMotion) {
            s0.style.opacity = (1 - smoothstep(0.05, 0.35, splitP)).toFixed(3);
          } else if (splitP <= 0.16) {
            const ant = easeInOutCubic(splitP / 0.16);
            s0.style.backgroundColor = "#0b0b0d";
            if (newspaperStageRef.current) {
              newspaperStageRef.current.style.transform = `scale(${lerp(1, 1.022, ant).toFixed(4)})`;
            }
            if (seamCrackRef.current) {
              seamCrackRef.current.style.opacity = ant.toFixed(3);
              seamCrackRef.current.style.transform = `translateX(-50%) scaleX(${lerp(0.2, 2.2, ant).toFixed(2)})`;
            }
            if (paperLeftRef.current && paperRightRef.current) {
              paperLeftRef.current.style.transform = "";
              paperLeftRef.current.style.opacity = "1";
              paperRightRef.current.style.transform = "";
              paperRightRef.current.style.opacity = "1";
            }
            if (shadeLeftRef.current && shadeRightRef.current) {
              shadeLeftRef.current.style.opacity = "0";
              shadeRightRef.current.style.opacity = "0";
            }
            if (ctaBadgeRef.current) ctaBadgeRef.current.style.opacity = (1 - ant).toFixed(3);

            // Mobile anticipation seam
            if (mobileTopRef.current && mobileBottomRef.current) {
              const nudge = lerp(0, 4, ant);
              const sc = lerp(1, 1.015, ant);
              mobileTopRef.current.style.transform = `translate3d(0, -${nudge.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
              mobileTopRef.current.style.opacity = "1";
              mobileBottomRef.current.style.transform = `translate3d(0, ${nudge.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
              mobileBottomRef.current.style.opacity = "1";
            }
            if (mobileShadeTopRef.current && mobileShadeBotRef.current) {
              mobileShadeTopRef.current.style.opacity = "0";
              mobileShadeBotRef.current.style.opacity = "0";
            }
            if (mobileSeamGlowRef.current) mobileSeamGlowRef.current.style.opacity = ant.toFixed(3);
          } else {
            const open = easeInOutCubic((splitP - 0.16) / 0.84);
            const alpha = splitP > 0.78 ? Math.max(0, 1 - (splitP - 0.78) / 0.22) : 1;
            const shadeOp = Math.min(0.45, open * 0.52);
            s0.style.backgroundColor = `rgba(11, 11, 13, ${Math.max(0, 1 - open * 1.9).toFixed(3)})`;
            if (seamCrackRef.current) seamCrackRef.current.style.opacity = "0";
            if (mobileSeamGlowRef.current) mobileSeamGlowRef.current.style.opacity = "0";
            if (ctaBadgeRef.current) ctaBadgeRef.current.style.opacity = "0";

            if (paperLeftRef.current && paperRightRef.current) {
              const xShift = lerp(0, 68, open);
              const sc = lerp(1.022, 1.12, open);
              const rotY = lerp(0, 58, open);
              paperLeftRef.current.style.transform = `translate3d(-${xShift.toFixed(2)}vw, 0, 0) scale(${sc.toFixed(4)}) rotateY(${rotY.toFixed(2)}deg)`;
              paperLeftRef.current.style.opacity = alpha.toFixed(3);
              paperRightRef.current.style.transform = `translate3d(${xShift.toFixed(2)}vw, 0, 0) scale(${sc.toFixed(4)}) rotateY(-${rotY.toFixed(2)}deg)`;
              paperRightRef.current.style.opacity = alpha.toFixed(3);
            }
            if (shadeLeftRef.current && shadeRightRef.current) {
              shadeLeftRef.current.style.opacity = shadeOp.toFixed(3);
              shadeRightRef.current.style.opacity = shadeOp.toFixed(3);
            }

            if (mobileTopRef.current && mobileBottomRef.current) {
              const yShift = lerp(0.5, 102, open);
              const scM = lerp(1.015, 1.14, open);
              const rotX = lerp(0, 58, open);
              mobileTopRef.current.style.transform = `translate3d(0, -${yShift.toFixed(2)}vh, 0) rotateX(${rotX.toFixed(2)}deg) scale(${scM.toFixed(4)})`;
              mobileTopRef.current.style.opacity = alpha.toFixed(3);
              mobileBottomRef.current.style.transform = `translate3d(0, ${yShift.toFixed(2)}vh, 0) rotateX(-${rotX.toFixed(2)}deg) scale(${scM.toFixed(4)})`;
              mobileBottomRef.current.style.opacity = alpha.toFixed(3);
            }
            if (mobileShadeTopRef.current && mobileShadeBotRef.current) {
              mobileShadeTopRef.current.style.opacity = shadeOp.toFixed(3);
              mobileShadeBotRef.current.style.opacity = shadeOp.toFixed(3);
            }
          }
        }
      }

      // Detached Burst Cards across Stage 1 (p = 0.04 -> 0.32)
      const burstP = clamp((p - 0.02) / 0.30, 0, 1);
      if (fx) {
        if (burstP > 0.01 && burstP < 0.99 && !reduceMotion) {
          fx.classList.add("is-active");
          for (let i = 0; i < burstCardDefs.length; i += 1) {
            const el = burstCardRefs.current[i];
            const def = burstCardDefs[i];
            if (!el || !def) continue;
            if (burstP < def.delay) {
              el.style.opacity = "0";
              continue;
            }
            const bt = Math.min(1, (burstP - def.delay) / (1 - def.delay));
            const be = easeOutQuart(bt);
            const tx = lerp(0, def.dx, be);
            const ty = lerp(0, def.dy, be);
            const bScale = lerp(0.3, isMobileView ? 1.55 : 1.72, be);
            const bRot = lerp(0, def.rot, be);
            const bOpacity =
              bt < 0.15 ? bt / 0.15 : bt > 0.72 ? Math.max(0, 1 - (bt - 0.72) / 0.28) : 1;
            el.style.opacity = bOpacity.toFixed(3);
            el.style.transform = `translate3d(calc(-50% + ${tx.toFixed(2)}vw), calc(-50% + ${ty.toFixed(2)}vh), 0) scale(${bScale.toFixed(4)}) rotate(${bRot.toFixed(2)}deg)`;
          }
        } else if (fx.classList.contains("is-active")) {
          fx.classList.remove("is-active");
        }
      }

      // 2) Stage 2: Fast 3D Editorial Photo Tunnel (wakes at p = 0.04, arrives at album at p = 1.00 after 3.5s)
      const tunnelAlpha = smoothstep(0.04, 0.20, p);
      const rawT = clamp((p - 0.08) / 0.92, 0, 1);

      if (s2) {
        s2.style.opacity = tunnelAlpha.toFixed(3);
        s2.classList.toggle("is-active", tunnelAlpha > 0.45);
      }

      const easedT = reduceMotion ? 1 : easeExpoCubicOut(rawT);
      const cameraTravel = easedT * HERO_START_Z;
      const cx = bounds.vw * 0.5;
      const cy = bounds.vh * 0.5;
      const focal = isMobileView ? 420 : 560;

      let parallaxX = 0;
      let parallaxY = 0;
      if (isFinePointer && !reduceMotion) {
        const lerpF = Math.min(1, (dt / 1000) * 5.0);
        rt.smoothMouseX += (rt.mouseX - rt.smoothMouseX) * lerpF;
        rt.smoothMouseY += (rt.mouseY - rt.smoothMouseY) * lerpF;
        parallaxX = -rt.smoothMouseX * 24;
        parallaxY = -rt.smoothMouseY * 16;
      }

      for (let i = 0; i < tunnelSpecs.length; i += 1) {
        const el = tunnelCardRefs.current[i];
        const card = tunnelSpecs[i];
        if (!el || !card) continue;

        const z = card.startZ - cameraTravel;
        if (tunnelAlpha <= 0.01 || z < -focal + 60 || z > 2400) {
          if (el.style.visibility !== "hidden") {
            el.style.visibility = "hidden";
            el.style.opacity = "0";
          }
          continue;
        }
        const scale = focal / (focal + z);
        const screenX = cx + card.x * scale + parallaxX * scale - card.baseW * 0.5;
        const screenY = cy + card.y * scale + parallaxY * scale - card.baseH * 0.5;
        let opacity = 1;
        if (z < 160) opacity = Math.max(0, (z + 220) / 380);
        else if (z > 1750) opacity = Math.max(0, 1 - (z - 1750) / 650);

        el.style.visibility = opacity > 0.01 ? "visible" : "hidden";
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0) scale(${scale.toFixed(4)}) rotate(${card.rot}deg)`;
      }

      const overscrollPx = Math.max(0, window.scrollY - (bounds.top + bounds.maxScroll));
      const exitP = TUNNEL_FIX_ENABLED ? 0 : clamp(overscrollPx / Math.max(120, bounds.vh * 0.42), 0, 1);
      const exitFade = TUNNEL_FIX_ENABLED ? 1 : clamp(1 - easeInOutCubic(exitP) * 1.15, 0, 1);
      const headerExit = TUNNEL_FIX_ENABLED ? 1 : clamp(1 - overscrollPx / 110, 0, 1);

      const heroEl = heroAnchorRef.current;
      if (heroEl) {
        const heroZ = HERO_START_Z - cameraTravel;
        const heroScale = focal / (focal + heroZ);
        const rawHeroOpacity =
          tunnelAlpha <= 0.02
            ? 0
            : heroZ > 1750
              ? Math.max(0, 1 - (heroZ - 1750) / 450)
              : 1;
        const heroOpacity = rawHeroOpacity * exitFade;
        const exitScale = reduceMotion ? heroScale : heroScale * lerp(1, 0.92, exitP);
        const exitLiftY = reduceMotion ? 0 : -exitP * 26;
        heroEl.style.visibility = heroOpacity > 0.01 ? "visible" : "hidden";
        heroEl.style.opacity = heroOpacity.toFixed(3);
        heroEl.style.transform = `translate3d(calc(-50% + ${(parallaxX * 0.45).toFixed(1)}px), calc(-50% + ${(parallaxY * 0.45 + exitLiftY).toFixed(1)}px), 0) scale(${exitScale.toFixed(4)})`;
        heroEl.style.willChange = p >= 1 && exitP === 0 ? "auto" : "transform, opacity";
      }

      // Handwritten "ready to stalk us" reveal at 80% tunnel flight
      const showHandwritten = tunnelAlpha > 0.5 && rawT >= 0.78;
      if (showHandwritten !== rt.lastHandwritten) {
        rt.lastHandwritten = showHandwritten;
        handwrittenRef.current?.classList.toggle("revealed", showHandwritten);
      }

      const showCue = tunnelAlpha > 0.6 && rawT >= 0.94;
      if (showCue !== rt.lastCue) {
        rt.lastCue = showCue;
        heroCueRef.current?.classList.toggle("visible", showCue);
      }

      if (stage2HeaderRef.current) {
        stage2HeaderRef.current.style.opacity = (tunnelAlpha * headerExit).toFixed(3);
      }
      if (exitVeilRef.current) {
        exitVeilRef.current.style.opacity = exitP.toFixed(3);
      }
    };
    paintSettledFrame = (now: number) => frame(now, false);
    if (TUNNEL_FIX_ENABLED && !stage3Open && !runtimeRef.current.autoSeqActive && runtimeRef.current.seqProgress >= 0.995) {
      paintSettledFrame(performance.now());
    }

    const start = () => {
      if (rafId !== 0) return;
      lastTs = performance.now();
      rafId = requestAnimationFrame(frame);
    };
    rafStarter = start;
    if (
      GALLERY_GATE_ENABLED &&
      !stage3Open &&
      (runtimeRef.current.gateState === "playing-forward" ||
        runtimeRef.current.gateState === "playing-reverse" ||
        runtimeRef.current.gateState === "cooldown")
    ) {
      const rt = runtimeRef.current;
      if (!gateLockRef.current) {
        const animDurMs = reduceMotion
          ? GALLERY_GATE_CONFIG.REDUCED_MOTION_MS
          : Math.max(1000, tunnelDurationMsRef.current || 3500);
        const maxLockMs =
          animDurMs + GALLERY_GATE_CONFIG.COOLDOWN_MS + GALLERY_GATE_CONFIG.FAILSAFE_EXTRA_MS;
        gateLockRef.current = acquireScrollLock(
          rt.gateState === "playing-reverse" ? "gallery-reverse" : "gallery-forward",
          maxLockMs,
          () => finishTransitionTo(rt.pendingTargetState),
        );
      }
      if (rt.gateState === "cooldown" && cooldownTimer === null) {
        const rem = Math.max(0, Math.round(rt.cooldownEndsAt - performance.now()));
        cooldownTimer = window.setTimeout(() => {
          cooldownTimer = null;
          finishTransitionTo(rt.pendingTargetState);
        }, rem);
      }
      pushGateDomAndTelemetry();
      start();
    } else if (runtimeRef.current.autoSeqActive) {
      start();
    }
    const stop = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              const rt = runtimeRef.current;
              rt.inView = entry.isIntersecting;
              if (entry.isIntersecting) start();
              else if (!rt.autoSeqActive && rt.gateState !== "cooldown") stop();
            },
            { threshold: 0 },
          )
        : null;
    io?.observe(track);
    if (!io) {
      runtimeRef.current.inView = true;
      start();
    }

    let resizeTimer: number | null = null;
    let resizeRaf = 0;
    const onResize = (force = false) => {
      if (resizeTimer !== null) {
        window.clearTimeout(resizeTimer);
        resizeTimer = null;
      }
      const scheduleRaf = () => {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          measure(force);
          syncScroll();
        });
      };
      if (force) {
        scheduleRaf();
        return;
      }
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        scheduleRaf();
      }, 150);
    };
    const onViewportResize = () => onResize(false);
    const onDomResize = () => onResize(TUNNEL_FIX_ENABLED);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onDomResize) : null;
    ro?.observe(track);
    const newsSec = document.querySelector<HTMLElement>('[data-newspaper-section="true"]');
    const newsSheet = getOrigSheet();
    if (newsSec) ro?.observe(newsSec);
    if (newsSheet) ro?.observe(newsSheet);
    const onVisibilityChange = () => {
      if (!GALLERY_GATE_ENABLED || !document.hidden) return;
      const rt = runtimeRef.current;
      if (
        rt.gateState === "playing-forward" ||
        rt.gateState === "playing-reverse" ||
        rt.gateState === "cooldown"
      ) {
        finishTransitionTo(rt.pendingTargetState);
      }
    };

    window.addEventListener("scroll", syncScroll, { passive: true });
    window.addEventListener("resize", onViewportResize, { passive: true });
    window.visualViewport?.addEventListener("resize", onViewportResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stop();
      io?.disconnect();
      ro?.disconnect();
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (intentResetTimer !== null) window.clearTimeout(intentResetTimer);
      detachEdgeListeners();
      releaseGateLock();
      gateStartForwardRef.current = null;
      gateStartReverseRef.current = null;
      window.removeEventListener("scroll", syncScroll);
      window.removeEventListener("resize", onViewportResize);
      window.visualViewport?.removeEventListener("resize", onViewportResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      const liveSheet = getOrigSheet();
      if (liveSheet) {
        liveSheet.style.opacity = "";
        liveSheet.style.pointerEvents = "";
      }
    };
  }, [
    burstCardDefs,
    tunnelSpecs,
    isMobileView,
    isFinePointer,
    reduceMotion,
    stage3Open,
  ]);

  const activeLightboxPhoto =
    lightboxIdx !== null ? activeWallPhotos[lightboxIdx] ?? null : null;

  useEffect(() => {
    if (!activeLightboxPhoto) {
      setLightboxFullLoaded(false);
      return;
    }
    setLightboxFullLoaded(activeLightboxPhoto.fullSrc === activeLightboxPhoto.thumbSrc);
  }, [activeLightboxPhoto]);

  return (
    <div ref={trackRef} className="eg-track">
      <div ref={stickyStageRef} className="eg-sticky-stage">
        {/* STAGE 2: Fast 3D Editorial Photo Tunnel (sits behind Stage 0 for zero-cut plunge) */}
        <div ref={stage2Ref} className="eg-stage2" aria-label="3D Editorial Photo Tunnel">
          {!EDITORIAL_TYPE_ENABLED && (
            <div ref={stage2HeaderRef} className="eg-stage2-header">
              <span className="eg-wordmark">
                GENZONE // {activeAlbum ? activeAlbum.title.toUpperCase() : "WALL OF MEMORIES"}
              </span>
            </div>
          )}

          <div className="eg-tunnel-viewport">
            <div className="eg-tunnel-cards-layer">
              {tunnelSpecs.map((spec, idx) => (
                <div
                  key={spec.id}
                  ref={(el) => {
                    tunnelCardRefs.current[idx] = el;
                  }}
                  className="eg-tunnel-card"
                  style={{ width: `${spec.baseW}px`, height: `${spec.baseH}px` }}
                >
                  <img src={spec.thumbSrc} alt={spec.alt} loading="eager" decoding="async" />
                </div>
              ))}
            </div>
          </div>

          {/* Centered Admin Album Front Cover + Editorial Title + Album Selector */}
          <div ref={heroAnchorRef} className="eg-hero-anchor">
            <div ref={handwrittenRef} className="eg-handwritten-text" aria-hidden="true">
              {EDITORIAL_TYPE_ENABLED ? editorialCopy.gallery.heading : "ready to stalk us"}
            </div>

            <div
              role="button"
              tabIndex={0}
              className="eg-hero-card"
              aria-label={`Open ${activeAlbum?.title || galleryCfg.defaultAlbumTitle} album`}
              onClick={openStage3}
              onKeyDown={(e: ReactKeyboardEvent<HTMLDivElement>) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openStage3();
                }
              }}
            >
              <img
                src={heroCoverUrl}
                alt={activeAlbum?.title || "Album Collection Cover"}
                decoding="async"
              />
              {activeAlbum && (
                <div className="eg-hero-album-meta">
                  <div
                    className={
                      EDITORIAL_TYPE_ENABLED
                        ? "eg-hero-meta-count"
                        : "font-mono text-[10px] uppercase tracking-[0.16em] text-cyan"
                    }
                  >
                    {EDITORIAL_TYPE_ENABLED
                      ? `${activeAlbum.photos.length} ${activeAlbum.photos.length === 1 ? "photo" : "photos"}`
                      : `${activeAlbum.photos.length} ${activeAlbum.photos.length === 1 ? "PHOTO" : "PHOTOS"}`}
                  </div>
                  <div
                    className={
                      EDITORIAL_TYPE_ENABLED
                        ? "eg-hero-meta-title"
                        : "font-display text-lg font-bold uppercase tracking-tight text-white"
                    }
                  >
                    {activeAlbum.title}
                  </div>
                </div>
              )}
            </div>

            <div ref={heroCueRef} className="eg-hero-cue">
              {EDITORIAL_TYPE_ENABLED
                ? editorialCopy.gallery.formatOpenHint(
                    activeAlbum?.title || galleryCfg.defaultAlbumTitle.toLowerCase(),
                    activeAlbum?.photos.length ?? 0,
                  )
                : isFinePointer
                  ? "click photo to open album"
                  : "tap photo to open album"}
            </div>

            {mappedAlbums.length > 1 && (
              <div className="eg-album-pills" role="group" aria-label="Select gallery album">
                {mappedAlbums.map((alb, idx) => (
                  <button
                    key={alb.id}
                    type="button"
                    onClick={() => setSelectedAlbumIdx(idx)}
                    className={`eg-album-pill ${idx === safeAlbumIdx ? "active" : ""}`}
                  >
                    {alb.title} · {alb.photos.length}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Seamless Obsidian Curtain Veil exiting Gallery into Panel */}
          <div ref={exitVeilRef} className="eg-exit-veil" aria-hidden="true" />
        </div>

        {/* STAGE 0 / STAGE 1: Original Newspaper Split Doors (Desktop Vertical Fold + Mobile Viewport Fold) */}
        <div ref={stage0Ref} className="eg-stage0" aria-hidden="true">
          <div
            role="button"
            tabIndex={0}
            aria-label="Enter 3D Editorial Gallery"
            onClick={triggerEnterGallery}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                triggerEnterGallery();
              }
            }}
            className="eg-desktop-orig-wrap"
          >
            <div ref={newspaperStageRef} className="eg-orig-sheet-stage">
              <div ref={seamCrackRef} className="eg-seam-crack" />
              <div ref={paperLeftRef} className="eg-orig-door eg-orig-door-left">
                <div ref={origLeftHostRef} className="eg-orig-clone-host" />
                <div ref={shadeLeftRef} className="eg-paper-shade" />
              </div>
              <div ref={paperRightRef} className="eg-orig-door eg-orig-door-right">
                <div ref={origRightHostRef} className="eg-orig-clone-host" />
                <div ref={shadeRightRef} className="eg-paper-shade" />
              </div>
            </div>
            <div ref={ctaBadgeRef} className="eg-np-cta-badge">
              <span ref={ctaFillRef} className="eg-np-cta-fill" aria-hidden="true" />
              <span className="eg-np-cta-label">
                {EDITORIAL_TYPE_ENABLED ? editorialCopy.gallery.ctaLabel : "SCROLL OR CLICK TO ENTER ↗"}
              </span>
            </div>
          </div>

          {/* Mobile Horizontal Fold Split across the original newspaper */}
          <div
            className="eg-mobile-split-wrap"
            onPointerDown={(e) => {
              splitTapStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
            }}
            onPointerMove={(e) => {
              const s = splitTapStartRef.current;
              if (!s.moved && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) {
                s.moved = true;
              }
            }}
            onClick={triggerEnterGallery}
          >
            <div ref={mobileTopRef} className="eg-orig-mobile-half eg-orig-mobile-top">
              <div ref={mobileTopAnchorRef} className="eg-orig-mobile-sheet-anchor">
                <div ref={origMobileTopHostRef} className="eg-orig-clone-host" />
              </div>
              <div ref={mobileShadeTopRef} className="eg-paper-shade" />
            </div>

            <div ref={mobileSeamGlowRef} className="eg-mobile-seam-glow" />

            <div ref={mobileBottomRef} className="eg-orig-mobile-half eg-orig-mobile-bottom">
              <div ref={mobileBotAnchorRef} className="eg-orig-mobile-sheet-anchor">
                <div ref={origMobileBotHostRef} className="eg-orig-clone-host" />
              </div>
              <div ref={mobileShadeBotRef} className="eg-paper-shade" />
            </div>
            <div ref={mobileIntentBadgeRef} className="eg-mobile-intent-badge" aria-hidden="true">
              <span ref={mobileIntentFillRef} className="eg-mobile-intent-fill" />
            </div>
          </div>
        </div>

        {/* STAGE 1 FX: Detached Editorial Burst Cards Launching Out from Split Seam */}
        <div ref={stage1FxRef} className="eg-stage1-fx" aria-hidden="true">
          {burstCardDefs.map((def, idx) => (
            <div
              key={def.id}
              ref={(el) => {
                burstCardRefs.current[idx] = el;
              }}
              className="eg-burst-card"
            >
              <img src={def.thumbSrc} alt={def.alt} decoding="async" />
            </div>
          ))}
        </div>

        {EDITORIAL_TYPE_ENABLED && (
          <div
            ref={stage2HeaderRef}
            className="eg-stage2-header"
            style={{ opacity: 0, zIndex: 32 }}
          >
            <span className="eg-wordmark">
              {editorialCopy.gallery.formatKicker(activeAlbum?.title, label)}
            </span>
          </div>
        )}
      </div>

      {/* STAGE 3: 3D Tilted Wall-to-Flat Admin Album & Swipeable Lightbox (Portal above Nav) */}
      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <section
              className={`eg-stage3 ${stage3Open ? "is-open" : ""}`}
              role="dialog"
              aria-modal={stage3Open}
              aria-label={activeAlbum?.title || "Stalk Archive Album"}
            >
              <header className="eg-stage3-header">
                <div className="eg-stage3-header-left">
                  <button type="button" onClick={closeStage3} className="eg-header-btn">
                    {galleryCfg.backButtonLabel}
                  </button>
                  {mappedAlbums.map((alb, idx) => (
                    <button
                      key={`s3-${alb.id}`}
                      type="button"
                      onClick={() => {
                        setSelectedAlbumIdx(idx);
                        playWallOpeningAnimation();
                      }}
                      className={`eg-header-btn ${idx === safeAlbumIdx ? "active" : ""}`}
                    >
                      {alb.title} ({alb.photos.length})
                    </button>
                  ))}
                </div>
                <div className="eg-stage3-header-right">
                  <button
                    type="button"
                    onClick={closeStage3}
                    aria-label="Close album viewer"
                    className="eg-header-btn"
                  >
                    {galleryCfg.closeButtonLabel}
                  </button>
                </div>
              </header>

              <div
                className={`eg-wall-vignette ${isTilted3D || wallOpening ? "visible" : ""} ${
                  wallOpening && !isTilted3D ? "instant" : ""
                }`}
                aria-hidden="true"
              />

              <div ref={albumScrollRef} className="eg-album-scroll">
                <div className="eg-album-perspective-wrap">
                  <div
                    className={[
                      "eg-album-wall",
                      wallOpening ? "is-opening instant" : "",
                      isTilted3D ? "is-tilted" : "",
                      wallFlat && !isTilted3D ? "is-flat" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    {wallColumns.map((colItems, cIdx) => (
                      <div
                        key={`col-${cIdx}`}
                        className={`eg-wall-col ${wallOpening ? "instant" : ""}`}
                      >
                        {colItems.map(({ photo, index }) => (
                          <div
                            key={`${photo.id}-${index}`}
                            role="button"
                            tabIndex={0}
                            aria-label={`View ${photo.caption || `photo ${index + 1}`}`}
                            onClick={() => setLightboxIdx(index)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setLightboxIdx(index);
                              }
                            }}
                            className={`eg-wall-card eg-ratio-${photo.ratio}`}
                          >
                            <img
                              src={photo.thumbSrc}
                              alt={photo.alt}
                              loading={index < 12 ? "eager" : "lazy"}
                              decoding="async"
                            />
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Full-screen Swipeable Lightbox */}
            <div
              className={`eg-lightbox ${activeLightboxPhoto ? "is-open" : ""}`}
              role="dialog"
              aria-modal="true"
              aria-label="Photo Lightbox"
              onClick={(e) => {
                if (e.target === e.currentTarget) setLightboxIdx(null);
              }}
              onTouchStart={(e: ReactTouchEvent<HTMLDivElement>) => {
                if (e.touches.length === 1) {
                  touchSwipeRef.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY };
                }
              }}
              onTouchEnd={(e: ReactTouchEvent<HTMLDivElement>) => {
                const start = touchSwipeRef.current;
                touchSwipeRef.current = null;
                if (!start || e.changedTouches.length !== 1 || activeWallPhotos.length === 0) return;
                const dx = e.changedTouches[0]!.clientX - start.x;
                const dy = e.changedTouches[0]!.clientY - start.y;
                if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
                  setLightboxIdx((prev) =>
                    prev === null
                      ? 0
                      : (prev + (dx < 0 ? 1 : -1) + activeWallPhotos.length) %
                        activeWallPhotos.length,
                  );
                }
              }}
            >
              <div className="eg-lightbox-top">
                <span className="eg-lightbox-counter">
                  {activeAlbum
                    ? `${EDITORIAL_TYPE_ENABLED ? activeAlbum.title : activeAlbum.title.toUpperCase()} · `
                    : ""}
                  {lightboxIdx !== null
                    ? EDITORIAL_TYPE_ENABLED
                      ? `${lightboxIdx + 1} of ${activeWallPhotos.length}`
                      : `${String(lightboxIdx + 1).padStart(2, "0")} / ${String(
                          activeWallPhotos.length,
                        ).padStart(2, "0")}`
                    : ""}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="Close Lightbox"
                  className="eg-lightbox-btn"
                >
                  ×
                </button>
              </div>

              <div
                className="eg-lightbox-stage"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setLightboxIdx(null);
                }}
              >
                {activeWallPhotos.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((prev) =>
                        prev === null
                          ? 0
                          : (prev - 1 + activeWallPhotos.length) % activeWallPhotos.length,
                      )
                    }
                    aria-label="Previous Photo"
                    className="eg-lightbox-btn eg-lightbox-prev"
                  >
                    ‹
                  </button>
                )}

                {activeLightboxPhoto && (
                  <>
                    <div className="eg-lightbox-frame">
                      {activeLightboxPhoto.thumbSrc && !lightboxFullLoaded && (
                        <img
                          src={activeLightboxPhoto.thumbSrc}
                          alt=""
                          aria-hidden="true"
                          className="eg-lightbox-img eg-lightbox-thumb"
                          decoding="async"
                        />
                      )}
                      <img
                        key={activeLightboxPhoto.id}
                        src={activeLightboxPhoto.fullSrc}
                        alt={activeLightboxPhoto.alt}
                        className={`eg-lightbox-img eg-lightbox-full ${lightboxFullLoaded ? "is-loaded" : ""}`}
                        decoding="async"
                        onLoad={() => setLightboxFullLoaded(true)}
                        onError={() => setLightboxFullLoaded(true)}
                      />
                    </div>
                    {activeLightboxPhoto.caption && (
                      <p
                        className={
                          EDITORIAL_TYPE_ENABLED
                            ? "eg-lightbox-caption mt-3 max-w-xl px-4 text-center"
                            : "mt-3 max-w-xl px-4 text-center font-mono text-xs text-white/75"
                        }
                      >
                        {activeLightboxPhoto.caption}
                      </p>
                    )}
                  </>
                )}

                {activeWallPhotos.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((prev) =>
                        prev === null ? 0 : (prev + 1) % activeWallPhotos.length,
                      )
                    }
                    aria-label="Next Photo"
                    className="eg-lightbox-btn eg-lightbox-next"
                  >
                    ›
                  </button>
                )}
              </div>
            </div>
          </>,
          document.body,
        )}
      {/* Scroll-spy & #gallery anchor sentinel starting after the newspaper height */}
      <section
        id="gallery"
        aria-label={`${label} — ${heading}`}
        className="eg-gallery-spy-sentinel scroll-mt-0"
      />
    </div>
  );
}

export default EditorialGallery;
