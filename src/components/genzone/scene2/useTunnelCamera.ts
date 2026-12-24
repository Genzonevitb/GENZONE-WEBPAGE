import { useEffect } from "react";
import { useMotionValue, useSpring, useTransform } from "motion/react";
import type { RefObject } from "react";
import { CAM_X_DESKTOP, CAM_Y_DESKTOP, KEYS, PITCH, TRAVEL, YAW, interpolateKeyframes } from "./timeline";

/**
 * Single smoothed scroll progress driving BOTH the WebGL tunnel camera
 * and the CSS-3D DOM world using identical cubic smoothstep easing & dolly position
 * so DOM graffiti stays locked to WebGL concrete walls with 0px float mid-scroll.
 * Uses cached bounds + passive scroll listener + height-jolt guard for reliable scroll responsiveness.
 */
export function useTunnelCamera(ref: RefObject<HTMLElement | null>, L: number) {
  const rawProgress = useMotionValue(0);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;

    const cache = { top: 0, maxScroll: 1, lastW: 0, lastH: 0 };

    const measure = (force = false) => {
      const nextW = document.documentElement.clientWidth || window.innerWidth || 1440;
      const rawH = window.innerHeight || 900;
      const isTouch =
        nextW < 768 ||
        (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches);
      if (
        !force &&
        isTouch &&
        cache.lastW > 0 &&
        Math.abs(nextW - cache.lastW) <= 2 &&
        Math.abs(rawH - cache.lastH) < 120
      ) {
        return;
      }
      const stableH = force || !isTouch || Math.abs(nextW - cache.lastW) > 2 ? rawH : Math.max(cache.lastH, rawH);
      const rect = el.getBoundingClientRect();
      cache.top = rect.top + window.scrollY;
      cache.maxScroll = Math.max(1, el.offsetHeight - stableH);
      cache.lastW = nextW;
      cache.lastH = stableH;
    };

    const sync = () => {
      const p = Math.max(0, Math.min(1, (window.scrollY - cache.top) / cache.maxScroll));
      rawProgress.set(p);
    };

    let timer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        measure(false);
        sync();
      }, 120);
    };

    measure(true);
    sync();

    const obs = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    obs?.observe(el);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      obs?.disconnect();
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", onResize);
      if (timer) clearTimeout(timer);
    };
  }, [rawProgress, ref]);

  const p = useSpring(rawProgress, {
    stiffness: 180,
    damping: 34,
    mass: 0.35,
    restDelta: 0.0001,
  });

  const travel = useTransform(p, (latest) => interpolateKeyframes(latest, KEYS, TRAVEL) * L);
  const yaw = useTransform(p, (latest) => interpolateKeyframes(latest, KEYS, YAW));
  const pitch = useTransform(p, (latest) => interpolateKeyframes(latest, KEYS, PITCH));
  const camX = useTransform(p, (latest) => interpolateKeyframes(latest, KEYS, CAM_X_DESKTOP));
  const camY = useTransform(p, (latest) => interpolateKeyframes(latest, KEYS, CAM_Y_DESKTOP));

  return { rawProgress, p, travel, yaw, pitch, camX, camY };
}
