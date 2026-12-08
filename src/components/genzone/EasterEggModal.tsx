import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Sparkles, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

export const DEFAULT_EASTER_EGG_MESSAGES = [
  "You found it. Welcome to the zone.",
  "Back again? Level 2 unlocked — you know the secret.",
  "Third time's legendary. Official GenZone insider unlocked.",
] as const;

export const DEFAULT_EASTER_EGG_MESSAGE = DEFAULT_EASTER_EGG_MESSAGES[0];

const CONFETTI_COLORS = ["#FF168A", "#00D9FF", "#FFD500", "#FFFFFF"] as const;
const CONFETTI_DURATION_MS = 2000;
const AUTO_DISMISS_MS = 6000;

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  color: string;
}

export interface EasterEggModalProps {
  open: boolean;
  message: string;
  attempt?: number | undefined;
  totalAttempts?: number | undefined;
  onClose: () => void;
}

export function EasterEggModal({
  open,
  message,
  attempt,
  totalAttempts = 3,
  onClose,
}: EasterEggModalProps) {
  const [mounted, setMounted] = useState(false);
  const reduceMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  const isReducedMotion = Boolean(
    reduceMotion ||
    (mounted &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true),
  );

  // Auto-dismiss after ~6s and close on Escape
  useEffect(() => {
    if (!open) return;

    const timer = window.setTimeout(() => {
      onCloseRef.current();
    }, AUTO_DISMISS_MS);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [open]);

  // Move focus into dialog on open, trap Tab inside, and restore focus on close
  useEffect(() => {
    if (!open || !mounted) return;

    prevFocusRef.current = document.activeElement as HTMLElement | null;

    const rafId = window.requestAnimationFrame(() => {
      if (closeButtonRef.current) {
        closeButtonRef.current.focus();
      } else {
        dialogRef.current?.focus();
      }
    });

    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]):not([tabindex="-1"]), [href]:not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) {
        e.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;

      if (e.shiftKey) {
        if (
          document.activeElement === first ||
          !dialogRef.current.contains(document.activeElement)
        ) {
          e.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !dialogRef.current.contains(document.activeElement)
      ) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleTab);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleTab);
      const prev = prevFocusRef.current;
      prevFocusRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [open, mounted]);

  // Confetti burst (~2s), skipped completely under prefers-reduced-motion
  useEffect(() => {
    if (!open || !mounted || isReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const originX = width * 0.5;
    const originY = height * 0.44;
    const count = width < 640 ? 75 : 110;
    const particles: ConfettiParticle[] = Array.from({ length: count }, (_, i) => {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const speed = 4 + Math.random() * 10;
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? "#00D9FF";
      return {
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4.5,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.28,
        color,
      };
    });

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, width, height);

      if (elapsed >= CONFETTI_DURATION_MS) {
        rafId = 0;
        return;
      }

      const fadeProgress =
        elapsed > CONFETTI_DURATION_MS * 0.65
          ? 1 - (elapsed - CONFETTI_DURATION_MS * 0.65) / (CONFETTI_DURATION_MS * 0.35)
          : 1;
      const alpha = Math.max(0, Math.min(1, fadeProgress));

      for (const p of particles) {
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.24;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("resize", resize);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("resize", resize);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [open, mounted, isReducedMotion]);

  if (!mounted || typeof document === "undefined") return null;

  const displayMessage = message.trim() || DEFAULT_EASTER_EGG_MESSAGE;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="easter-egg-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-5 backdrop-blur-md cursor-pointer"
        >
          {!isReducedMotion && (
            <canvas
              ref={canvasRef}
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-[121] h-full w-full"
            />
          )}

          <motion.div
            ref={dialogRef}
            data-easter-egg-modal="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            tabIndex={-1}
            initial={isReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 14 }}
            animate={isReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={isReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-[122] w-full max-w-md overflow-hidden rounded-2xl border border-pink/45 bg-black p-6 shadow-[0_0_50px_rgba(255,22,138,0.28),0_0_32px_rgba(0,217,255,0.18)] focus:outline-none sm:p-8"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-neon"
            />

            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan/40 bg-cyan/10 px-3 py-1">
                <Sparkles className="h-3.5 w-3.5 text-yellow" aria-hidden="true" />
                <span
                  id={titleId}
                  className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan"
                >
                  {attempt ? `GenZone Secret · ${attempt}/${totalAttempts}` : "GenZone Secret"}
                </span>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                aria-label="Close secret message"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/75 transition-colors hover:border-pink/60 hover:text-pink focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p
              id={descId}
              className="mt-5 font-display text-2xl font-black leading-snug tracking-tight text-white sm:text-3xl"
            >
              {displayMessage}
            </p>

            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.2em] text-white/50">
              Click anywhere or press Esc to close
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
