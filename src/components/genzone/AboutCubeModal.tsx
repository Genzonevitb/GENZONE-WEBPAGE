import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { accentForCubeSlot, CUBE_ACCENT_THEMES, type AboutCubeFace } from "@/content/aboutCube";

interface AboutCubeModalProps {
  faces: readonly AboutCubeFace[];
  activeIndex: number | null;
  onSelectIndex: (index: number) => void;
  onClose: () => void;
}

export function AboutCubeModal({
  faces,
  activeIndex,
  onSelectIndex,
  onClose,
}: AboutCubeModalProps) {
  const reduce = useReducedMotion();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const isOpen = activeIndex !== null && faces.length > 0;
  const safeIndex =
    isOpen && activeIndex !== null
      ? ((activeIndex % faces.length) + faces.length) % faces.length
      : 0;
  const face = isOpen ? faces[safeIndex] : undefined;
  const theme = CUBE_ACCENT_THEMES[accentForCubeSlot(safeIndex)];

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || faces.length === 0) return;

    const rafId = requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        onSelectIndex((safeIndex + 1) % faces.length);
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        onSelectIndex((safeIndex - 1 + faces.length) % faces.length);
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) return;

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, faces.length, safeIndex, onSelectIndex, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && face && (
        <motion.div
          key="about-cube-backdrop"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.01 : 0.35, ease: "easeOut" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="about-cube-glass-card relative flex max-h-[80vh] w-[min(85vw,740px)] flex-col overflow-hidden rounded-3xl border bg-background/85 backdrop-blur-xl outline-none"
            style={{
              borderColor: theme.borderColor,
              backgroundImage: theme.glassBg,
              boxShadow: theme.glowShadow,
            }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.86, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 16 }}
            transition={{
              duration: reduce ? 0.01 : 0.45,
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            <div
              className="about-cube-sheen pointer-events-none absolute inset-0"
              aria-hidden="true"
            />

            {/* Header: counter + close */}
            <div className="relative z-10 flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4 sm:px-8 sm:py-5">
              <span
                className="font-mono text-xs uppercase tracking-[0.24em] text-muted-foreground"
                aria-live="polite"
              >
                {safeIndex + 1} / {faces.length}
              </span>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close face view"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white/80 transition-colors hover:border-white/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable body: heading + full info */}
            <div className="relative z-10 flex-1 overflow-y-auto px-6 py-6 sm:px-8 sm:py-8">
              <h2
                id={titleId}
                className="font-display text-2xl font-black uppercase leading-tight tracking-tight text-white sm:text-4xl"
                style={{ textShadow: "0 2px 18px rgba(0, 0, 0, 0.65)" }}
              >
                {face.title}
              </h2>

              <p className="mt-5 whitespace-pre-wrap text-base leading-relaxed text-white/90 sm:text-lg">
                {face.body}
              </p>
            </div>

            {/* Navigation footer */}
            <div className="relative z-10 flex items-center justify-between gap-3 border-t border-white/10 bg-black/35 px-6 py-4 sm:px-8">
              <button
                type="button"
                onClick={() => onSelectIndex((safeIndex - 1 + faces.length) % faces.length)}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 font-mono text-xs uppercase tracking-wider text-white/85 transition-colors hover:border-cyan/60 hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <ChevronLeft size={15} />
                Prev
              </button>

              <span className="hidden font-mono text-[10px] uppercase tracking-[0.26em] text-muted-foreground sm:inline">
                Arrows navigate · Esc close
              </span>

              <button
                type="button"
                onClick={() => onSelectIndex((safeIndex + 1) % faces.length)}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 font-mono text-xs uppercase tracking-wider text-white/85 transition-colors hover:border-cyan/60 hover:text-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                Next
                <ChevronRight size={15} />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
