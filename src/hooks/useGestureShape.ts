import { useEffect, useRef, type RefObject } from "react";

export type GestureDirection = "L" | "R" | "U" | "D";

export interface GestureRun {
  dir: GestureDirection;
  length: number;
}

export const DEFAULT_MIN_DISTANCE = 8;
export const DEFAULT_MIN_SEGMENT = 18;
export const DEFAULT_MAX_DURATION_MS = 5000;
export const DEFAULT_PATTERNS = [
  "LDRUL",
  "ULDRUL",
  "DLDRUL",
  "LDRULD",
  "ULDRULD",
  "LDRULR",
  "ULDRULR",
  "LDRURL",
  "LDRL",
  "ULDRL",
  "DLDRL",
  "LDRLD",
  "ULDRLD",
] as const;

const CAPITAL_G_PATTERNS = new Set<string>(DEFAULT_PATTERNS);
const TWO_STROKE_WINDOW_MS = 2500;

interface CStrokeCandidate {
  time: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Classifies a movement delta (screen space, where +y is down) into L/R/U/D.
 */
export function classifyDirection(dx: number, dy: number): GestureDirection {
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? "R" : "L";
  }
  return dy < 0 ? "U" : "D";
}

/**
 * Coalesces tiny sandwiched hand wobbles (A -> micro-blip -> A), drops short
 * jitter runs shorter than `minSegment`, and merges consecutive equal directions.
 */
export function simplifyRuns(
  runs: readonly GestureRun[],
  minSegment = DEFAULT_MIN_SEGMENT,
): string {
  const blipThreshold = Math.min(16, minSegment * 0.85);
  let working: GestureRun[] = runs.map((r) => ({ ...r }));

  let changed = true;
  while (changed) {
    changed = false;
    const next: GestureRun[] = [];
    for (let i = 0; i < working.length; i += 1) {
      const prev = next[next.length - 1];
      const curr = working[i];
      const after = working[i + 1];
      if (
        prev &&
        curr &&
        after &&
        prev.dir === after.dir &&
        curr.dir !== prev.dir &&
        curr.length < blipThreshold
      ) {
        prev.length += after.length;
        i += 1;
        changed = true;
      } else if (curr) {
        if (prev && prev.dir === curr.dir) {
          prev.length += curr.length;
          changed = true;
        } else {
          next.push({ ...curr });
        }
      }
    }
    working = next;
  }

  const merged: GestureDirection[] = [];
  for (const run of working) {
    if (run.length < minSegment) continue;
    if (merged[merged.length - 1] !== run.dir) {
      merged.push(run.dir);
    }
  }
  return merged.join("");
}

function getBounds(points: ReadonlyArray<{ x: number; y: number }>) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let totalPathLen = 0;

  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    if (!pt) continue;
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
    if (i > 0) {
      const prev = points[i - 1];
      if (prev) totalPathLen += Math.hypot(pt.x - prev.x, pt.y - prev.y);
    }
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    totalPathLen,
  };
}

/**
 * Validates geometric invariants of a single-stroke capital "G" so natural human
 * curves/hooks succeed while closed circles ("O"), "C"s, lines, and scribbles fail.
 */
export function isValidCapitalG(
  points: ReadonlyArray<{ x: number; y: number }>,
  minSegment = DEFAULT_MIN_SEGMENT,
): boolean {
  const start = points[0];
  const end = points[points.length - 1];
  if (!start || !end || points.length < 4) return false;

  const { minX, maxX, minY, maxY, width, height, totalPathLen } = getBounds(points);
  if (width < Math.max(30, minSegment * 1.5) || height < Math.max(36, minSegment * 1.9)) {
    return false;
  }

  const aspect = width / height;
  if (aspect < 0.35 || aspect > 2.5) return false;
  if (totalPathLen > 4.8 * Math.max(width, height)) return false;

  // Starts in the upper half
  if ((start.y - minY) / height > 0.5) return false;

  // Locate leftmost excursion and subsequent lower-right turn before crossbar
  let idxLeft = 0;
  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i];
    if (pt && pt.x <= minX + width * 0.28) {
      idxLeft = i;
      break;
    }
  }

  let turnIdx = -1;
  let turnX = -Infinity;
  for (let i = idxLeft; i < points.length - 1; i += 1) {
    const pt = points[i];
    if (pt && pt.y >= minY + height * 0.4 && pt.x >= turnX) {
      turnX = pt.x;
      turnIdx = i;
    }
  }
  const turnPt = turnIdx >= 0 ? points[turnIdx] : undefined;
  if (!turnPt) return false;

  // Crossbar must pull inward left after the lower-right turn (supports slight right-back return too)
  let minXAfterTurn = Infinity;
  let minYAfterTurn = Infinity;
  for (let i = turnIdx; i < points.length; i += 1) {
    const pt = points[i];
    if (!pt) continue;
    if (pt.x < minXAfterTurn) minXAfterTurn = pt.x;
    if (pt.y < minYAfterTurn) minYAfterTurn = pt.y;
  }

  if (turnPt.x - minXAfterTurn < Math.max(12, width * 0.14)) return false;
  if (maxY - minYAfterTurn < height * 0.15) return false;

  const endRelY = (end.y - minY) / height;
  const barInwardRelX = (minXAfterTurn - minX) / width;
  if (endRelY < 0.18 || endRelY > 0.88) return false;
  if (barInwardRelX < 0.05 || barInwardRelX > 0.86) return false;

  // Reject closed circles returning near top-start
  const closeDist = Math.hypot(end.x - start.x, end.y - start.y);
  if (closeDist < Math.max(16, height * 0.18)) return false;

  return true;
}

/**
 * Checks if stroke 1 looks like an open capital "C" (first half of a 2-stroke "G").
 */
function parseOpenC(
  points: ReadonlyArray<{ x: number; y: number }>,
  pattern: string,
): Omit<CStrokeCandidate, "time"> | null {
  if (!["LDR", "ULDR", "DLDR", "LDRU", "ULDRU"].includes(pattern)) return null;
  if (points.length < 3) return null;
  const start = points[0];
  const end = points[points.length - 1];
  if (!start || !end) return null;

  const { minX, maxX, minY, maxY, width, height, totalPathLen } = getBounds(points);
  if (width < 28 || height < 38) return null;
  if (totalPathLen > 3.6 * Math.max(width, height)) return null;
  if ((start.y - minY) / height > 0.45) return null;
  if ((end.y - minY) / height < 0.45) return null;
  // Open on the right (doesn't close back onto start)
  if (Math.hypot(end.x - start.x, end.y - start.y) < height * 0.3) return null;

  return { minX, maxX, minY, maxY };
}

/**
 * Checks if stroke 2 completes a 2-stroke "G" (crossbar "─" / "┐" / "┘" inside C's mid/right).
 */
function completesCWithCrossbar(
  cBox: CStrokeCandidate,
  points: ReadonlyArray<{ x: number; y: number }>,
  pattern: string,
): boolean {
  if (points.length < 2) return false;
  if (!["L", "R", "LD", "UL", "DL", "RD", "LU"].includes(pattern)) return false;

  const start = points[0];
  const end = points[points.length - 1];
  if (!start || !end) return false;

  const cW = cBox.maxX - cBox.minX;
  const cH = cBox.maxY - cBox.minY;
  const dx = Math.abs(end.x - start.x);
  if (dx < Math.max(14, cW * 0.18)) return false;

  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;
  const inHorizBand = midX >= cBox.minX + cW * 0.25 && midX <= cBox.maxX + cW * 0.35;
  const inVertBand = midY >= cBox.minY + cH * 0.2 && midY <= cBox.maxY - cH * 0.1;
  return inHorizBand && inVertBand;
}

/**
 * Convenience recognizer for a discrete point sequence (useful in unit tests).
 */
export function recognizeGesturePoints(
  points: ReadonlyArray<{ x: number; y: number }>,
  minDistance = DEFAULT_MIN_DISTANCE,
  minSegment = DEFAULT_MIN_SEGMENT,
): string {
  const first = points[0];
  if (!first) return "";

  let lastX = first.x;
  let lastY = first.y;
  const runs: GestureRun[] = [];
  const sampled: Array<{ x: number; y: number }> = [first];

  for (let i = 1; i < points.length; i += 1) {
    const pt = points[i];
    if (!pt) continue;
    const dx = pt.x - lastX;
    const dy = pt.y - lastY;
    const dist = Math.hypot(dx, dy);
    if (dist < minDistance) continue;

    lastX = pt.x;
    lastY = pt.y;
    sampled.push(pt);
    const dir = classifyDirection(dx, dy);
    const tail = runs[runs.length - 1];
    if (tail && tail.dir === dir) {
      tail.length += dist;
    } else {
      runs.push({ dir, length: dist });
    }
  }

  const last = points[points.length - 1];
  if (last) sampled.push(last);

  const pattern = simplifyRuns(runs, minSegment);
  if (CAPITAL_G_PATTERNS.has(pattern) && !isValidCapitalG(sampled, minSegment)) {
    return "";
  }
  return pattern;
}

export interface UseGestureShapeOptions {
  targetRef: RefObject<HTMLElement | null>;
  onMatch: (pattern: string) => void;
  enabled?: boolean | undefined;
  patterns?: readonly string[] | undefined;
  minDistance?: number | undefined;
  minSegment?: number | undefined;
  maxDurationMs?: number | undefined;
  trailPathRef?: RefObject<SVGPathElement | null> | undefined;
}

/**
 * Recognizes a capital "G" gesture via Pointer Events only. Supports single-stroke
 * curved/wobbly "G"s as well as quick 2-stroke "C" + crossbar "G"s. Uses refs
 * internally so pointermove triggers zero React re-renders.
 */
export function useGestureShape({
  targetRef,
  onMatch,
  enabled = true,
  patterns = DEFAULT_PATTERNS,
  minDistance = DEFAULT_MIN_DISTANCE,
  minSegment = DEFAULT_MIN_SEGMENT,
  maxDurationMs = DEFAULT_MAX_DURATION_MS,
  trailPathRef,
}: UseGestureShapeOptions): void {
  const onMatchRef = useRef(onMatch);
  onMatchRef.current = onMatch;

  const patternsRef = useRef(patterns);
  patternsRef.current = patterns;

  const trailRef = useRef(trailPathRef);
  trailRef.current = trailPathRef;

  const activePointerIdRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);
  const lastSampleRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const sampledPointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const runsRef = useRef<GestureRun[]>([]);
  const pendingCRef = useRef<CStrokeCandidate | null>(null);
  const rectRef = useRef<{ left: number; top: number }>({ left: 0, top: 0 });
  const lastTrailPointRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const trailPathDataRef = useRef("");
  const fadeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = targetRef.current;

    const clearFadeTimer = () => {
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = null;
      }
    };

    const fadeOutTrail = (immediate = false) => {
      const pathEl = trailRef.current?.current;
      if (!pathEl) return;
      clearFadeTimer();
      const reduceMotion =
        immediate ||
        (typeof window !== "undefined" &&
          window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true);

      if (reduceMotion) {
        pathEl.style.transition = "none";
        pathEl.style.opacity = "0";
        pathEl.setAttribute("d", "");
        trailPathDataRef.current = "";
        return;
      }

      pathEl.style.transition = "opacity 350ms ease-out";
      pathEl.style.opacity = "0";
      fadeTimerRef.current = window.setTimeout(() => {
        fadeTimerRef.current = null;
        if (trailRef.current?.current) {
          trailRef.current.current.setAttribute("d", "");
        }
        trailPathDataRef.current = "";
      }, 360);
    };

    const releaseCaptureSafe = (pointerId: number) => {
      if (!el) return;
      try {
        if (el.hasPointerCapture?.(pointerId)) {
          el.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if capture was already released or unsupported
      }
    };

    const resetStroke = (immediateTrail = false) => {
      if (activePointerIdRef.current !== null) {
        releaseCaptureSafe(activePointerIdRef.current);
        activePointerIdRef.current = null;
      }
      sampledPointsRef.current = [];
      runsRef.current = [];
      startTimeRef.current = 0;
      fadeOutTrail(immediateTrail);
    };

    if (!el || !enabled) {
      pendingCRef.current = null;
      resetStroke(true);
      return () => {
        clearFadeTimer();
      };
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (activePointerIdRef.current !== null) return;

      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest("a, button, input, textarea, select, [role='button']")) {
        return;
      }

      // Stop browser native text-selection / image-drag from interrupting mouse strokes
      if (e.pointerType === "mouse" && e.cancelable) {
        e.preventDefault();
      }

      clearFadeTimer();
      activePointerIdRef.current = e.pointerId;
      startTimeRef.current = performance.now();
      lastSampleRef.current = { x: e.clientX, y: e.clientY };
      sampledPointsRef.current = [{ x: e.clientX, y: e.clientY }];
      runsRef.current = [];

      try {
        el.setPointerCapture?.(e.pointerId);
      } catch {
        // Synthetic events outside native pointer stream may throw NotFoundError
      }

      const pathEl = trailRef.current?.current;
      if (pathEl) {
        const rect = el.getBoundingClientRect();
        rectRef.current = { left: rect.left, top: rect.top };
        const x = Math.round((e.clientX - rect.left) * 10) / 10;
        const y = Math.round((e.clientY - rect.top) * 10) / 10;
        lastTrailPointRef.current = { x, y };
        trailPathDataRef.current = `M ${x} ${y}`;
        pathEl.style.transition = "none";
        pathEl.style.opacity = "1";
        pathEl.setAttribute("d", trailPathDataRef.current);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (activePointerIdRef.current !== e.pointerId) return;

      const pathEl = trailRef.current?.current;
      if (pathEl) {
        const tx = Math.round((e.clientX - rectRef.current.left) * 10) / 10;
        const ty = Math.round((e.clientY - rectRef.current.top) * 10) / 10;
        const tdx = tx - lastTrailPointRef.current.x;
        const tdy = ty - lastTrailPointRef.current.y;
        if (tdx * tdx + tdy * tdy >= 4) {
          lastTrailPointRef.current = { x: tx, y: ty };
          trailPathDataRef.current += ` L ${tx} ${ty}`;
          pathEl.setAttribute("d", trailPathDataRef.current);
        }
      }

      const dx = e.clientX - lastSampleRef.current.x;
      const dy = e.clientY - lastSampleRef.current.y;
      const dist = Math.hypot(dx, dy);
      if (dist < minDistance) return;

      lastSampleRef.current = { x: e.clientX, y: e.clientY };
      sampledPointsRef.current.push({ x: e.clientX, y: e.clientY });
      const dir = classifyDirection(dx, dy);
      const runs = runsRef.current;
      const tail = runs[runs.length - 1];
      if (tail && tail.dir === dir) {
        tail.length += dist;
      } else {
        runs.push({ dir, length: dist });
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (activePointerIdRef.current !== e.pointerId) return;

      const dx = e.clientX - lastSampleRef.current.x;
      const dy = e.clientY - lastSampleRef.current.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= minDistance) {
        const dir = classifyDirection(dx, dy);
        const runs = runsRef.current;
        const tail = runs[runs.length - 1];
        if (tail && tail.dir === dir) {
          tail.length += dist;
        } else {
          runs.push({ dir, length: dist });
        }
      }

      const pts = [...sampledPointsRef.current, { x: e.clientX, y: e.clientY }];
      const now = performance.now();
      const duration = now - startTimeRef.current;
      const candidate = simplifyRuns(runsRef.current, minSegment);
      resetStroke(false);

      if (duration > maxDurationMs) {
        pendingCRef.current = null;
        return;
      }

      const isSingleG =
        patternsRef.current.includes(candidate) &&
        (!CAPITAL_G_PATTERNS.has(candidate) || isValidCapitalG(pts, minSegment));

      if (isSingleG) {
        pendingCRef.current = null;
        onMatchRef.current(candidate);
        return;
      }

      // Check 2-stroke "C" + crossbar completion when default G patterns are active
      const usesDefaultG = patternsRef.current.includes("LDRUL");
      if (usesDefaultG) {
        const pending = pendingCRef.current;
        if (
          pending &&
          now - pending.time <= TWO_STROKE_WINDOW_MS &&
          completesCWithCrossbar(pending, pts, candidate)
        ) {
          pendingCRef.current = null;
          onMatchRef.current("LDRUL");
          return;
        }

        const cCandidate = parseOpenC(pts, candidate);
        pendingCRef.current = cCandidate ? { ...cCandidate, time: now } : null;
      }
    };

    const handlePointerCancel = (e: PointerEvent) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      resetStroke(false);
    };

    el.addEventListener("pointerdown", handlePointerDown);
    el.addEventListener("pointermove", handlePointerMove);
    el.addEventListener("pointerup", handlePointerUp);
    el.addEventListener("pointercancel", handlePointerCancel);

    return () => {
      el.removeEventListener("pointerdown", handlePointerDown);
      el.removeEventListener("pointermove", handlePointerMove);
      el.removeEventListener("pointerup", handlePointerUp);
      el.removeEventListener("pointercancel", handlePointerCancel);
      resetStroke(true);
    };
  }, [targetRef, enabled, minDistance, minSegment, maxDurationMs]);
}
