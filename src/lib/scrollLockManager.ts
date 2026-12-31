/**
 * Shared Reference-Counted Scroll Lock Manager & Gallery Gate Config
 *
 * Used by the Newspaper -> Gallery transition gate (and reusable by any future
 * overlay/flash lock so locks never fight each other). Outside an active lock,
 * zero non-passive listeners remain attached and native touch scroll runs untouched.
 */

export const GALLERY_GATE_ENABLED = true;

export const GALLERY_GATE_CONFIG = {
  /** Accumulated wheel/key intent required at edge before transitioning (px). */
  INTENT_THRESHOLD_PX: 220,
  /** Accumulated touch-drag intent required at edge before transitioning (px). */
  INTENT_THRESHOLD_TOUCH_PX: 160,
  /** Idle pause that resets the intent accumulator to 0 (ms). */
  INTENT_RESET_MS: 250,
  /** Short exponential decay time constant while input sits idle (ms). */
  INTENT_DECAY_TAU_MS: 320,
  /** Post-animation momentum/inertia swallow cooldown (ms). */
  COOLDOWN_MS: 450,
  /** Keyboard step weights for deliberate intent accumulation (px). */
  KEY_ARROW_STEP_PX: 60,
  KEY_PAGE_STEP_PX: 220,
  /** Failsafe headroom added to animation + cooldown before force-unlock (ms). */
  FAILSAFE_EXTRA_MS: 1500,
  /** Short cross-fade duration when prefers-reduced-motion is enabled (ms). */
  REDUCED_MOTION_MS: 450,
} as const;

export type GalleryGateTransitionState =
  | "idle"
  | "armed-down"
  | "playing-forward"
  | "cooldown"
  | "settled"
  | "armed-up"
  | "playing-reverse";

export interface GalleryGateTelemetry {
  enabled: boolean;
  transitionState: GalleryGateTransitionState;
  intentPx: number;
  intentThresholdPx: number;
  intentDir: "none" | "down" | "up";
  intentRatio: number;
  locked: boolean;
  lockCount: number;
  lockReasons: string[];
  cooldownRemainingMs: number;
}

const BLOCKED_SCROLL_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "PageDown",
  "PageUp",
  " ",
  "Spacebar",
  "Home",
  "End",
]);

interface LockRecord {
  id: number;
  reason: string;
  failsafeTimer: ReturnType<typeof setTimeout> | null;
}

const activeLocks = new Map<number, LockRecord>();
let nextLockId = 1;
let listenersAttached = false;
let prevOverscrollBehavior = "";
let prevTouchAction = "";
let prevScrollbarGutter = "";
let prevBodyOverscrollBehavior = "";
let prevBodyTouchAction = "";

const gateTelemetry: {
  transitionState: GalleryGateTransitionState;
  intentPx: number;
  intentThresholdPx: number;
  intentDir: "none" | "down" | "up";
  cooldownEndsAt: number;
} = {
  transitionState: "idle",
  intentPx: 0,
  intentThresholdPx: GALLERY_GATE_CONFIG.INTENT_THRESHOLD_PX,
  intentDir: "none",
  cooldownEndsAt: 0,
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return true;
  return false;
}

function onLockedWheel(e: WheelEvent): void {
  if (activeLocks.size === 0) return;
  if (e.cancelable) e.preventDefault();
  e.stopPropagation();
}

function onLockedTouchMove(e: TouchEvent): void {
  if (activeLocks.size === 0) return;
  if (e.cancelable) e.preventDefault();
  e.stopPropagation();
}

function onLockedKeyDown(e: KeyboardEvent): void {
  if (activeLocks.size === 0) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (isEditableTarget(e.target)) return;
  if (BLOCKED_SCROLL_KEYS.has(e.key)) {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
  }
}

function onLockedGesture(e: Event): void {
  if (activeLocks.size === 0) return;
  if (e.cancelable) e.preventDefault();
}

function onLockedMouseDown(e: MouseEvent): void {
  if (activeLocks.size === 0) return;
  // Block middle-click autoscroll
  if (e.button === 1 && e.cancelable) {
    e.preventDefault();
  }
}

function attachLockListeners(): void {
  if (listenersAttached || typeof window === "undefined" || typeof document === "undefined") return;
  listenersAttached = true;

  const root = document.documentElement;
  const body = document.body;

  prevOverscrollBehavior = root.style.overscrollBehavior;
  prevTouchAction = root.style.touchAction;
  prevScrollbarGutter = root.style.scrollbarGutter;
  prevBodyOverscrollBehavior = body?.style.overscrollBehavior ?? "";
  prevBodyTouchAction = body?.style.touchAction ?? "";

  root.style.overscrollBehavior = "none";
  root.style.touchAction = "none";
  root.style.scrollbarGutter = "stable";
  if (body) {
    body.style.overscrollBehavior = "none";
    body.style.touchAction = "none";
  }

  root.dataset["scrollLocked"] = "true";

  const np = { passive: false, capture: true } as const;
  window.addEventListener("wheel", onLockedWheel, np);
  window.addEventListener("touchmove", onLockedTouchMove, np);
  window.addEventListener("keydown", onLockedKeyDown, { capture: true });
  window.addEventListener("gesturestart", onLockedGesture, np);
  window.addEventListener("gesturechange", onLockedGesture, np);
  window.addEventListener("gestureend", onLockedGesture, np);
  window.addEventListener("mousedown", onLockedMouseDown, np);
}

function detachLockListeners(): void {
  if (!listenersAttached || typeof window === "undefined" || typeof document === "undefined") return;
  listenersAttached = false;

  const np = { capture: true } as const;
  window.removeEventListener("wheel", onLockedWheel, np);
  window.removeEventListener("touchmove", onLockedTouchMove, np);
  window.removeEventListener("keydown", onLockedKeyDown, np);
  window.removeEventListener("gesturestart", onLockedGesture, np);
  window.removeEventListener("gesturechange", onLockedGesture, np);
  window.removeEventListener("gestureend", onLockedGesture, np);
  window.removeEventListener("mousedown", onLockedMouseDown, np);

  const root = document.documentElement;
  const body = document.body;

  root.style.overscrollBehavior = prevOverscrollBehavior;
  root.style.touchAction = prevTouchAction;
  root.style.scrollbarGutter = prevScrollbarGutter;
  if (body) {
    body.style.overscrollBehavior = prevBodyOverscrollBehavior;
    body.style.touchAction = prevBodyTouchAction;
  }

  delete root.dataset["scrollLocked"];
}

export interface ScrollLockHandle {
  readonly id: number;
  release: () => void;
}

/**
 * Acquires a reference-counted scroll lock without setting `position: fixed` on body
 * or mutating `scrollTop`. Guaranteed to release automatically via `maxDurationMs` failsafe.
 */
export function acquireScrollLock(
  reason: string,
  maxDurationMs?: number,
  onFailsafe?: () => void,
): ScrollLockHandle {
  const id = nextLockId++;
  let released = false;

  const release = () => {
    if (released) return;
    released = true;
    const rec = activeLocks.get(id);
    if (!rec) return;
    if (rec.failsafeTimer !== null) {
      clearTimeout(rec.failsafeTimer);
      rec.failsafeTimer = null;
    }
    activeLocks.delete(id);
    if (activeLocks.size === 0) {
      detachLockListeners();
    }
  };

  let failsafeTimer: ReturnType<typeof setTimeout> | null = null;
  if (typeof maxDurationMs === "number" && Number.isFinite(maxDurationMs) && maxDurationMs > 0) {
    failsafeTimer = setTimeout(() => {
      try {
        onFailsafe?.();
      } catch {
        // Never allow failsafe handler error to keep the page locked
      } finally {
        release();
      }
    }, Math.max(200, Math.round(maxDurationMs)));
  }

  activeLocks.set(id, { id, reason, failsafeTimer });
  if (activeLocks.size === 1) {
    attachLockListeners();
  }

  return { id, release };
}

export function isTransitionScrollLocked(): boolean {
  return activeLocks.size > 0;
}

export function forceReleaseAllScrollLocks(): void {
  for (const [, rec] of activeLocks) {
    if (rec.failsafeTimer !== null) {
      clearTimeout(rec.failsafeTimer);
      rec.failsafeTimer = null;
    }
  }
  activeLocks.clear();
  detachLockListeners();
}

export function updateGalleryGateTelemetry(patch: {
  transitionState?: GalleryGateTransitionState;
  intentPx?: number;
  intentThresholdPx?: number;
  intentDir?: "none" | "down" | "up";
  cooldownEndsAt?: number;
}): void {
  if (patch.transitionState !== undefined) gateTelemetry.transitionState = patch.transitionState;
  if (patch.intentPx !== undefined) gateTelemetry.intentPx = Math.max(0, patch.intentPx);
  if (patch.intentThresholdPx !== undefined) {
    gateTelemetry.intentThresholdPx = Math.max(1, patch.intentThresholdPx);
  }
  if (patch.intentDir !== undefined) gateTelemetry.intentDir = patch.intentDir;
  if (patch.cooldownEndsAt !== undefined) gateTelemetry.cooldownEndsAt = patch.cooldownEndsAt;
}

export function getGalleryGateTelemetry(): GalleryGateTelemetry {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  const cooldownRemainingMs = Math.max(0, Math.round(gateTelemetry.cooldownEndsAt - now));
  const thr = Math.max(1, gateTelemetry.intentThresholdPx);
  return {
    enabled: GALLERY_GATE_ENABLED,
    transitionState: gateTelemetry.transitionState,
    intentPx: Math.round(gateTelemetry.intentPx),
    intentThresholdPx: Math.round(thr),
    intentDir: gateTelemetry.intentDir,
    intentRatio: Math.min(1, Math.max(0, gateTelemetry.intentPx / thr)),
    locked: activeLocks.size > 0,
    lockCount: activeLocks.size,
    lockReasons: Array.from(activeLocks.values(), (r) => r.reason),
    cooldownRemainingMs,
  };
}
