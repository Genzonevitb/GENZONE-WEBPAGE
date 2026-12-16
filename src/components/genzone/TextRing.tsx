import { type MotionValue } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, type CSSProperties } from "react";

export interface TextRingSegment {
  text: string;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}

export interface TextRingProps {
  /** Plain text rendered around the cylinder when `segments` is omitted. */
  text: string;
  /** Optional styled slices whose text concatenates to form the ring copy. */
  segments?: TextRingSegment[] | undefined;
  /** Cylinder radius in px. */
  radius?: number | undefined;
  /** Angular sweep in degrees (default 300deg, leaving a 60deg gap behind). */
  arc?: number | undefined;
  /** Optional letter-spacing CSS value. */
  letterSpacing?: string | number | undefined;
  /** Seconds per full 360deg idle turn (0 disables idle rotation). */
  speed?: number | undefined;
  /** Container height around the cylinder ring. */
  height?: number | string | undefined;
  /** Extra CSS styling applied to the ring wrapper. */
  style?: CSSProperties | undefined;
  /** Extra classes applied to the ring wrapper. */
  className?: string | undefined;
  /** Render per-character (desktop) or per-word (mobile) glyphs around the ring. */
  mode?: "chars" | "words" | undefined;
  /** Optional scroll-driven additional Y-axis rotation in degrees. */
  scrollRotation?: MotionValue<number> | undefined;
  /** Scroll-driven multiplier fade applied per glyph (never on a preserve-3d parent). */
  scrollOpacity?: MotionValue<number> | undefined;
  /** Opacity applied to glyphs facing away from the viewer (default 0.25). */
  backOpacity?: number | undefined;
  /** Starting Y-axis angle offset in degrees. */
  initialAngle?: number | undefined;
  /** Subtle X-axis orbital tilt in degrees so the ring frames a central axis cleanly. */
  tiltX?: number | undefined;
  /** Pause idle animation (e.g. when off-screen or reduced motion is active). */
  paused?: boolean | undefined;
}

interface RingItem {
  key: string;
  content: string;
  angleDeg: number;
  className?: string | undefined;
  style?: CSSProperties | undefined;
}

function buildRingItems(
  text: string,
  segments: TextRingSegment[] | undefined,
  arc: number,
  mode: "chars" | "words",
): RingItem[] {
  const sourceSegments: TextRingSegment[] = segments && segments.length > 0 ? segments : [{ text }];

  if (mode === "words") {
    const rawWords: {
      content: string;
      className?: string | undefined;
      style?: CSSProperties | undefined;
    }[] = [];
    for (const seg of sourceSegments) {
      const parts = seg.text.trim().split(/\s+/).filter(Boolean);
      for (const word of parts) {
        rawWords.push({
          content: word,
          className: seg.className,
          style: seg.style,
        });
      }
    }
    const count = rawWords.length;
    if (count === 0) return [];
    const step = count > 1 ? arc / (count - 1) : 0;
    const startAngle = -arc / 2;

    return rawWords.map((w, idx) => ({
      key: `w-${idx}-${w.content}`,
      content: w.content,
      angleDeg: startAngle + idx * step,
      className: w.className,
      style: w.style,
    }));
  }

  const rawChars: {
    content: string;
    className?: string | undefined;
    style?: CSSProperties | undefined;
    charIndexInSeg: number;
    segLength: number;
  }[] = [];

  sourceSegments.forEach((seg, segIdx) => {
    const normalized = seg.text.trim();
    if (!normalized) return;
    if (segIdx > 0 && rawChars.length > 0) {
      rawChars.push({
        content: " ",
        className: seg.className,
        style: undefined,
        charIndexInSeg: -1,
        segLength: normalized.length,
      });
    }
    const chars = Array.from(normalized);
    chars.forEach((ch, chIdx) => {
      rawChars.push({
        content: ch,
        className: seg.className,
        style: seg.style,
        charIndexInSeg: chIdx,
        segLength: chars.length,
      });
    });
  });

  const count = rawChars.length;
  if (count === 0) return [];
  const step = count > 1 ? arc / (count - 1) : 0;
  const startAngle = -arc / 2;

  return rawChars.map((c, idx) => {
    let charStyle: CSSProperties | undefined = c.style;
    if (c.className?.includes("text-neon") && c.charIndexInSeg >= 0 && c.segLength > 1) {
      const pct = (c.charIndexInSeg / (c.segLength - 1)) * 100;
      charStyle = {
        ...c.style,
        backgroundSize: `${c.segLength * 100}% 100%`,
        backgroundPosition: `${pct}% 50%`,
      };
    }

    return {
      key: `c-${idx}`,
      content: c.content === " " ? "\u00A0" : c.content,
      angleDeg: startAngle + idx * step,
      className: c.className,
      style: charStyle,
    };
  });
}

export function TextRing({
  text,
  segments,
  radius = 340,
  arc = 300,
  letterSpacing,
  speed = 20,
  height = "6.5rem",
  style,
  className,
  mode = "chars",
  scrollRotation,
  scrollOpacity,
  backOpacity = 0.25,
  initialAngle = 0,
  tiltX = 11,
  paused = false,
}: TextRingProps) {
  const rotorRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const lastOpacitiesRef = useRef<string[]>([]);
  const lastBackRef = useRef<(boolean | undefined)[]>([]);
  const idleDegRef = useRef(initialAngle);
  const scrollDegRef = useRef(scrollRotation ? scrollRotation.get() : 0);
  const scrollOpacityRef = useRef(scrollOpacity ? scrollOpacity.get() : 1);

  const items = useMemo(
    () => buildRingItems(text, segments, arc, mode),
    [text, segments, arc, mode],
  );

  const itemsRef = useRef(items);
  itemsRef.current = items;

  const applyFrame = useCallback(() => {
    const totalDeg = idleDegRef.current + scrollDegRef.current;
    if (rotorRef.current) {
      rotorRef.current.style.transform = `rotateY(${totalDeg.toFixed(2)}deg)`;
    }

    const list = itemsRef.current;
    const opacityMult = scrollOpacityRef.current;
    for (let i = 0; i < list.length; i += 1) {
      const el = itemRefs.current[i];
      if (!el) continue;
      const item = list[i]!;
      const worldRad = ((item.angleDeg + totalDeg) * Math.PI) / 180;
      const facing = Math.cos(worldRad);
      const isBack = facing < 0;
      if (lastBackRef.current[i] !== isBack) {
        lastBackRef.current[i] = isBack;
        el.style.transform = `translate(-50%, -50%) rotateY(${item.angleDeg.toFixed(2)}deg) translateZ(${radius}px)${isBack ? " rotateY(180deg)" : ""}`;
      }

      const t = Math.max(0, Math.min(1, (facing + 0.25) / 0.95));
      const baseOpacity = backOpacity + (1 - backOpacity) * t;
      const opacity = (baseOpacity * opacityMult).toFixed(2);
      if (lastOpacitiesRef.current[i] !== opacity) {
        lastOpacitiesRef.current[i] = opacity;
        el.style.opacity = opacity;
      }
    }
  }, [backOpacity, radius]);

  useEffect(() => {
    lastBackRef.current = [];
    lastOpacitiesRef.current = [];
    scrollDegRef.current = scrollRotation ? scrollRotation.get() : 0;
    scrollOpacityRef.current = scrollOpacity ? scrollOpacity.get() : 1;
    applyFrame();
  }, [items, radius, scrollRotation, scrollOpacity, applyFrame]);

  useEffect(() => {
    if (!scrollRotation) return;
    return scrollRotation.on("change", (latest) => {
      scrollDegRef.current = typeof latest === "number" ? latest : 0;
      applyFrame();
    });
  }, [scrollRotation, applyFrame]);

  useEffect(() => {
    if (!scrollOpacity) return;
    return scrollOpacity.on("change", (latest) => {
      scrollOpacityRef.current = typeof latest === "number" ? latest : 1;
      applyFrame();
    });
  }, [scrollOpacity, applyFrame]);

  useEffect(() => {
    if (paused || !speed || speed <= 0) {
      applyFrame();
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    const degPerSec = 360 / speed;

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      if (scrollOpacityRef.current > 0.01) {
        idleDegRef.current = (idleDegRef.current + degPerSec * dt) % 360;
        applyFrame();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [paused, speed, applyFrame]);

  return (
    <div
      data-text-ring="true"
      data-text-ring-mode={mode}
      aria-label={text}
      className={`pointer-events-none relative flex items-center justify-center select-none ${className ?? ""}`}
      style={{
        height,
        transformStyle: "preserve-3d",
        transform: tiltX ? `rotateX(${tiltX}deg)` : undefined,
        letterSpacing,
        ...style,
      }}
    >
      <div
        ref={rotorRef}
        className="relative flex items-center justify-center"
        style={{
          transformStyle: "preserve-3d",
          transformOrigin: "50% 50%",
        }}
      >
        {items.map((item, idx) => {
          const initRad = ((item.angleDeg + initialAngle) * Math.PI) / 180;
          const isBackInit = Math.cos(initRad) < 0;
          return (
            <span
              key={item.key}
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              data-ring-item="true"
              aria-hidden="true"
              className={`absolute left-1/2 top-1/2 whitespace-nowrap font-display font-black uppercase leading-none tracking-tight ${item.className ?? ""}`}
              style={{
                transform: `translate(-50%, -50%) rotateY(${item.angleDeg.toFixed(2)}deg) translateZ(${radius}px)${isBackInit ? " rotateY(180deg)" : ""}`,
                transformStyle: "preserve-3d",
                transformOrigin: "50% 50%",
                ...item.style,
              }}
            >
              {item.content}
            </span>
          );
        })}
      </div>
    </div>
  );
}
