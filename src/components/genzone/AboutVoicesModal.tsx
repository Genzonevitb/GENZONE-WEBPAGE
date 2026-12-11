import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  normalizeVoiceAccent,
  VOICE_ACCENT_THEMES,
  type AboutVoiceMessage,
} from "@/content/aboutVoices";

interface AboutVoicesModalProps {
  messages: readonly AboutVoiceMessage[];
  activeIndex: number | null;
  onSelectIndex: (index: number) => void;
  onClose: () => void;
}

export function VoiceAvatar({
  photoUrl,
  name,
  borderColor,
  sizeClass = "h-11 w-11",
}: {
  photoUrl: string | null | undefined;
  name: string;
  borderColor: string;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  if (!photoUrl || imgFailed) {
    return null;
  }

  return (
    <div
      className={`${sizeClass} relative shrink-0 overflow-hidden rounded-full border bg-black/70`}
      style={{ borderColor }}
    >
      <img
        src={photoUrl}
        alt={name}
        draggable={false}
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export function AboutVoicesModal({
  messages,
  activeIndex,
  onSelectIndex,
  onClose,
}: AboutVoicesModalProps) {
  const reduce = useReducedMotion();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const isOpen = activeIndex !== null && messages.length > 0;
  const safeIndex =
    isOpen && activeIndex !== null
      ? ((activeIndex % messages.length) + messages.length) % messages.length
      : 0;
  const item = isOpen ? messages[safeIndex] : undefined;
  const theme = VOICE_ACCENT_THEMES[normalizeVoiceAccent(item?.accent)];

  // Lock body scroll while dialog is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Focus handling, keyboard controls (Esc / Left / Right), and Tab focus trap
  useEffect(() => {
    if (!isOpen || messages.length === 0) return;

    const rafId = requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === "ArrowRight" && messages.length > 1) {
        e.preventDefault();
        onSelectIndex((safeIndex + 1) % messages.length);
        return;
      }

      if (e.key === "ArrowLeft" && messages.length > 1) {
        e.preventDefault();
        onSelectIndex((safeIndex - 1 + messages.length) % messages.length);
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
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
  }, [isOpen, messages.length, safeIndex, onSelectIndex, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && item && (
        <motion.div
          className="fixed inset-0 z-[105] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.1 : 0.25, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 18 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: reduce ? 0.12 : 0.38, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex max-h-[84vh] w-[min(90vw,740px)] flex-col overflow-hidden rounded-3xl border shadow-2xl outline-none"
            style={{
              borderColor: theme.borderColor,
              backgroundImage: theme.glassBg,
              backgroundColor: "rgba(10, 10, 14, 0.94)",
              boxShadow: `${theme.glowShadow}, 0 30px 90px rgba(0, 0, 0, 0.85)`,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header + Close button */}
            <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 pb-4 pt-6 sm:px-9 sm:pt-8">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: theme.dotColor }}
                />
                <h2
                  id={titleId}
                  className="font-display text-2xl font-black uppercase leading-[1.04] tracking-tight text-white sm:text-4xl"
                >
                  {item.heading}
                </h2>
              </div>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                aria-label="Close message view"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white/80 transition-colors hover:border-pink hover:text-pink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <X size={18} />
              </button>
            </div>

            {/* Full untruncated message + author identity */}
            <div className="flex-1 overflow-y-auto px-6 py-6 sm:px-9 sm:py-8">
              <p className="whitespace-pre-line font-sans text-base leading-relaxed text-white/90 sm:text-xl sm:leading-relaxed">
                {item.message}
              </p>

              <div className="mt-8 flex items-center gap-4 border-t border-white/10 pt-5">
                <VoiceAvatar
                  photoUrl={item.photo_url}
                  name={item.person_name}
                  borderColor={theme.borderColor}
                  sizeClass="h-14 w-14"
                />
                <div className="min-w-0">
                  <p className="font-display text-base font-bold uppercase text-white sm:text-lg">
                    {item.person_name}
                  </p>
                  {item.person_role && (
                    <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mt-0.5">
                      {item.person_role}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Footer: Prev / Counter / Next */}
            <div className="flex items-center justify-between gap-4 border-t border-white/10 bg-black/35 px-6 py-4 sm:px-9">
              <button
                type="button"
                disabled={messages.length <= 1}
                onClick={() => onSelectIndex((safeIndex - 1 + messages.length) % messages.length)}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 font-mono text-xs uppercase tracking-wider text-white/85 transition-colors hover:border-cyan hover:text-cyan disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
              >
                <ChevronLeft size={15} />
                Prev
              </button>

              <span className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
                {safeIndex + 1} / {messages.length}
              </span>

              <button
                type="button"
                disabled={messages.length <= 1}
                onClick={() => onSelectIndex((safeIndex + 1) % messages.length)}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 py-2 font-mono text-xs uppercase tracking-wider text-white/85 transition-colors hover:border-cyan hover:text-cyan disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan"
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
