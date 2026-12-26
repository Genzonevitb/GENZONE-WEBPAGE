/**
 * Native Touch Scroll Stability & Viewport Height Anchor (`NATIVE_TOUCH_SCROLL`)
 *
 * Keeps mobile/tablet touch viewport height (`--vh-stable`) locked to the largest
 * innerHeight (lvh equivalent) per orientation, ignoring < 120 px height-only URL bar
 * resizes, and provides the optional `?debug=scroll` telemetry HUD.
 */

export const NATIVE_TOUCH_SCROLL = true;

let installed = false;
let cleanupFn: (() => void) | null = null;
let stableWidthPx = 0;
let stableHeightPx = 0;
let activeProgrammaticCancel: (() => void) | null = null;
let lastIntentionalScrollAt = 0;
let lastIntentionalSource = "";

export interface ScrollDebugEntry {
  ts: string;
  kind: "api" | "jump";
  label: string;
  detail: string;
}

const debugLogBuffer: ScrollDebugEntry[] = [];

function pushDebugEntry(entry: ScrollDebugEntry): void {
  debugLogBuffer.push(entry);
  if (debugLogBuffer.length > 24) {
    debugLogBuffer.shift();
  }
}

export function isMobileTouchViewport(): boolean {
  if (typeof window === "undefined") return false;
  const w = window.innerWidth || document.documentElement.clientWidth || 1440;
  if (w < 768) return true;
  if (w < 1024 && typeof window.matchMedia === "function") {
    return window.matchMedia("(pointer: coarse)").matches;
  }
  return false;
}

export function shouldIgnoreMobileResize(
  prevW: number,
  prevH: number,
  nextW: number,
  nextH: number,
): boolean {
  if (!NATIVE_TOUCH_SCROLL) return false;
  if (!isMobileTouchViewport()) return false;
  if (prevW <= 0 || prevH <= 0) return false;
  return Math.abs(nextW - prevW) <= 2 && Math.abs(nextH - prevH) < 120;
}

/**
 * Returns the stable viewport height in pixels (multiplied by `ratio`, e.g. 1.0 or 0.5).
 * When `NATIVE_TOUCH_SCROLL` is true on mobile/touch, returns the orientation-locked `--vh-stable * 100`.
 */
export function getStableViewportHeight(ratio = 1): number {
  if (typeof window === "undefined") return 900 * ratio;
  if (NATIVE_TOUCH_SCROLL && isMobileTouchViewport() && stableHeightPx > 0) {
    return stableHeightPx * ratio;
  }
  return (window.innerHeight || document.documentElement.clientHeight || 900) * ratio;
}

export function markProgrammaticScrollIntent(source: string): void {
  lastIntentionalSource = source;
  lastIntentionalScrollAt = performance.now();
}

export function registerCancellableSmoothScroll(cancel: (() => void) | null): void {
  activeProgrammaticCancel = cancel;
}

function measureLvhHeight(fallbackH: number): number {
  if (typeof document === "undefined" || !document.body) return fallbackH;
  try {
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none;contain:strict;";
    document.body.appendChild(probe);
    const measured = probe.getBoundingClientRect().height;
    probe.remove();
    if (Number.isFinite(measured) && measured > 200) {
      return Math.max(fallbackH, Math.round(measured));
    }
  } catch {
    // Ignore probe errors
  }
  return fallbackH;
}

function applyRootDataset(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!NATIVE_TOUCH_SCROLL) {
    delete root.dataset.nativeTouchScroll;
    delete root.dataset.mobileTouch;
    root.style.removeProperty("--vh-stable");
    return;
  }
  root.dataset.nativeTouchScroll = "true";
  root.dataset.mobileTouch = isMobileTouchViewport() ? "true" : "false";
  if (stableHeightPx > 0) {
    root.style.setProperty("--vh-stable", `${(stableHeightPx * 0.01).toFixed(4)}px`);
  }
}

function installDebugScrollOverlay(): () => void {
  const hud = document.createElement("aside");
  hud.setAttribute("data-scroll-debug-hud", "true");
  hud.setAttribute("aria-hidden", "true");
  hud.style.cssText = [
    "position:fixed",
    "left:8px",
    "bottom:8px",
    "z-index:99999",
    "max-width:min(360px,calc(100vw - 16px))",
    "padding:8px 10px",
    "border-radius:8px",
    "background:rgba(8,10,16,0.9)",
    "border:1px solid rgba(0,229,255,0.45)",
    "color:#e5f9ff",
    "font-family:JetBrains Mono,ui-monospace,monospace",
    "font-size:10px",
    "line-height:1.35",
    "pointer-events:none",
    "white-space:pre-wrap",
    "word-break:break-word",
  ].join(";");
  document.body.appendChild(hud);

  let lastUserInputAt = performance.now();
  const markInput = () => {
    lastUserInputAt = performance.now();
  };
  window.addEventListener("touchstart", markInput, { passive: true });
  window.addEventListener("touchmove", markInput, { passive: true });
  window.addEventListener("wheel", markInput, { passive: true });
  window.addEventListener("keydown", markInput, { passive: true });

  const origScrollTo = window.scrollTo.bind(window);
  const origScroll = window.scroll.bind(window);
  const origScrollBy = window.scrollBy.bind(window);
  const origScrollIntoView = Element.prototype.scrollIntoView;
  const origPushState = window.history.pushState.bind(window.history);
  const origReplaceState = window.history.replaceState.bind(window.history);

  const captureStack = () => {
    const raw = new Error().stack ?? "";
    return raw
      .split("\n")
      .slice(2, 5)
      .map((l) => l.trim())
      .join(" <- ");
  };

  const logCall = (name: string, args: unknown[]) => {
    const intent =
      performance.now() - lastIntentionalScrollAt < 1200 ? ` [intent:${lastIntentionalSource}]` : "";
    pushDebugEntry({
      ts: new Date().toISOString().slice(11, 23),
      kind: "api",
      label: `${name}${intent}`,
      detail: `${JSON.stringify(args)} | ${captureStack()}`,
    });
  };

  window.scrollTo = ((...args: unknown[]) => {
    logCall("scrollTo", args);
    return (origScrollTo as (...a: unknown[]) => void)(...args);
  }) as typeof window.scrollTo;

  window.scroll = ((...args: unknown[]) => {
    logCall("scroll", args);
    return (origScroll as (...a: unknown[]) => void)(...args);
  }) as typeof window.scroll;

  window.scrollBy = ((...args: unknown[]) => {
    logCall("scrollBy", args);
    return (origScrollBy as (...a: unknown[]) => void)(...args);
  }) as typeof window.scrollBy;

  Element.prototype.scrollIntoView = function (arg?: boolean | ScrollIntoViewOptions) {
    logCall(`scrollIntoView(${this.tagName.toLowerCase()}#${this.id || ""})`, [arg ?? true]);
    return origScrollIntoView.call(this, arg);
  };

  window.history.pushState = (data: unknown, unused: string, url?: string | URL | null) => {
    if (url) logCall("history.pushState", [String(url)]);
    return origPushState(data, unused, url);
  };

  window.history.replaceState = (data: unknown, unused: string, url?: string | URL | null) => {
    if (url && String(url).includes("#")) logCall("history.replaceState", [String(url)]);
    return origReplaceState(data, unused, url);
  };

  const onHashChange = () => {
    logCall("hashchange", [window.location.hash]);
  };
  window.addEventListener("hashchange", onHashChange);

  let prevSy = window.scrollY;
  let rafId = 0;

  const getActiveSectionLabel = () => {
    const ids = ["about", "events", "gallery", "panel", "feedback"];
    const sy = window.scrollY + window.innerHeight * 0.45;
    let active = "home";
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      if (el.offsetTop <= sy) active = id;
    }
    return active;
  };

  const tick = () => {
    const sy = Math.round(window.scrollY);
    const dy = sy - prevSy;
    const now = performance.now();
    if (Math.abs(dy) > 40 && now - lastUserInputAt > 150) {
      pushDebugEntry({
        ts: new Date().toISOString().slice(11, 23),
        kind: "jump",
        label: `JUMP ${dy > 0 ? "+" : ""}${dy}px (no user input in 150ms)`,
        detail: `${Math.round(prevSy)} -> ${sy} | active=${getActiveSectionLabel()}`,
      });
    }
    prevSy = sy;

    const vvH = window.visualViewport ? Math.round(window.visualViewport.height) : "-";
    const docH = Math.round(document.documentElement.scrollHeight);
    const lines = [
      `[scroll-debug] flag=${NATIVE_TOUCH_SCROLL} mobile=${isMobileTouchViewport()}`,
      `scrollY=${sy} | docH=${docH} | innerH=${window.innerHeight} | vvH=${vvH}`,
      `vhStable=${Math.round(stableHeightPx)}px | active=${getActiveSectionLabel()}`,
      ...debugLogBuffer.slice(-5).map((e) => `${e.ts} [${e.label}] ${e.detail}`),
    ];
    hud.textContent = lines.join("\n");
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(rafId);
    window.removeEventListener("touchstart", markInput);
    window.removeEventListener("touchmove", markInput);
    window.removeEventListener("wheel", markInput);
    window.removeEventListener("keydown", markInput);
    window.removeEventListener("hashchange", onHashChange);
    window.scrollTo = origScrollTo;
    window.scroll = origScroll;
    window.scrollBy = origScrollBy;
    Element.prototype.scrollIntoView = origScrollIntoView;
    window.history.pushState = origPushState;
    window.history.replaceState = origReplaceState;
    hud.remove();
  };
}

export function installMobileScrollStability(): () => void {
  if (typeof window === "undefined") return () => {};
  if (installed && cleanupFn) return cleanupFn;
  installed = true;

  const initW = window.innerWidth || document.documentElement.clientWidth || 1440;
  const initH = window.innerHeight || document.documentElement.clientHeight || 900;
  stableWidthPx = initW;
  stableHeightPx = isMobileTouchViewport() ? measureLvhHeight(initH) : initH;
  applyRootDataset();

  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  let lastOrientation =
    initW > initH ? "landscape" : "portrait";

  const commitStableSize = (force = false) => {
    const nextW = window.innerWidth || document.documentElement.clientWidth || stableWidthPx;
    const nextH = window.innerHeight || document.documentElement.clientHeight || stableHeightPx;
    const nextOrientation = nextW > nextH ? "landscape" : "portrait";
    const orientationChanged = nextOrientation !== lastOrientation;
    const widthChanged = Math.abs(nextW - stableWidthPx) > 2;
    const largeHeightChange = Math.abs(nextH - stableHeightPx) >= 120;

    if (!force && !orientationChanged && !widthChanged && !largeHeightChange) {
      return;
    }

    stableWidthPx = nextW;
    lastOrientation = nextOrientation;
    if (orientationChanged || widthChanged || largeHeightChange || force) {
      stableHeightPx = isMobileTouchViewport() ? measureLvhHeight(nextH) : nextH;
    }
    applyRootDataset();
  };

  const onResize = () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      commitStableSize(false);
    }, 150);
  };

  const onOrientation = () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      commitStableSize(true);
    }, 150);
  };

  const onTouchCancelSmoothScroll = () => {
    if (activeProgrammaticCancel) {
      const fn = activeProgrammaticCancel;
      activeProgrammaticCancel = null;
      fn();
    }
  };

  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("orientationchange", onOrientation, { passive: true });
  window.addEventListener("touchstart", onTouchCancelSmoothScroll, { passive: true });
  window.addEventListener("wheel", onTouchCancelSmoothScroll, { passive: true });

  const debugEnabled =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("debug") === "scroll";
  const teardownDebug = debugEnabled ? installDebugScrollOverlay() : null;

  cleanupFn = () => {
    installed = false;
    cleanupFn = null;
    if (resizeTimer) clearTimeout(resizeTimer);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("orientationchange", onOrientation);
    window.removeEventListener("touchstart", onTouchCancelSmoothScroll);
    window.removeEventListener("wheel", onTouchCancelSmoothScroll);
    teardownDebug?.();
    if (typeof document !== "undefined") {
      delete document.documentElement.dataset.nativeTouchScroll;
      delete document.documentElement.dataset.mobileTouch;
      document.documentElement.style.removeProperty("--vh-stable");
    }
  };

  return cleanupFn;
}
