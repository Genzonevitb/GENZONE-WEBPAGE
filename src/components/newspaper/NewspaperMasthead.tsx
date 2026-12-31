import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useSiteConfig } from "@/lib/config-context";
import { fontFamilyFor, type NewspaperConfig } from "./types";

function MastheadLogoMark() {
  const config = useSiteConfig();
  const [logoError, setLogoError] = useState(false);
  const siteId = (config["site_identity"] as { logo_url?: string; club_name?: string } | undefined) ?? {};
  const logoUrl =
    (!logoError && (siteId.logo_url || (typeof config["logo_url"] === "string" ? config["logo_url"] : null))) ||
    "/favicon.png";
  const clubName = siteId.club_name || (typeof config["club_name"] === "string" ? config["club_name"] : "GenZone");

  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#121212] bg-[#121212] sm:h-12 sm:w-12 md:h-14 md:w-14">
      <img
        src={logoUrl}
        alt={clubName}
        className="h-full w-full object-cover"
        onError={() => {
          if (!logoError) setLogoError(true);
        }}
      />
    </div>
  );
}

function FourPointStar({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 fill-[#141414] ${className}`} aria-hidden="true">
      <path d="M12 0 C12.6 8.2 15.8 11.4 24 12 C15.8 12.6 12.6 15.8 12 24 C11.4 15.8 8.2 12.6 0 12 C8.2 11.4 11.4 8.2 12 0Z" />
    </svg>
  );
}

/** Measures parent width and picks the largest single-line font size that never clips or splits words. */
function useFitHeadline(text: string, maxPx: number, minPx: number, widthRatio = 0.88) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLHeadingElement>(null);
  const charCount = Math.max(8, text.trim().length);
  // Conservative SSR-safe initial clamp so hydration matches cleanly without layout shift
  const initialVw = Math.min(8.5, Math.max(2.1, Number(((92 / charCount) * 1.65).toFixed(2))));
  const [fontSizePx, setFontSizePx] = useState<number | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const el = textRef.current;
    if (!wrap || !el) return;

    const fit = () => {
      const targetW = wrap.clientWidth * widthRatio;
      if (targetW < 80) return;
      el.style.whiteSpace = "nowrap";
      el.style.fontSize = `${maxPx}px`;
      const measured = el.scrollWidth || targetW;
      const scaled = measured > targetW ? (targetW / measured) * maxPx : maxPx;
      const clamped = Math.max(minPx, Math.min(maxPx, Math.floor(scaled)));
      el.style.whiteSpace = clamped <= minPx + 2 ? "normal" : "nowrap";
      el.style.fontSize = `${clamped}px`;
      setFontSizePx(clamped);
    };

    fit();
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(fit).catch(() => {});
    }
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [text, maxPx, minPx, widthRatio]);

  return { wrapRef, textRef, fallbackSize: `clamp(${minPx}px, ${initialVw}vw, ${maxPx}px)`, fontSizePx };
}

export interface NewspaperMastheadProps {
  config: NewspaperConfig;
  latestPastTitle?: string | null;
  reduceMotion: boolean;
}

export function NewspaperMasthead({ config, latestPastTitle, reduceMotion }: NewspaperMastheadProps) {
  const headlineText = config.mainHeadline.replace(
    /\{event\}/gi,
    latestPastTitle?.trim() || "CAMPUS EDITION",
  );

  const mastheadFit = useFitHeadline(config.mastheadTitle, 74, 24, 0.94);
  const bannerFit = useFitHeadline(headlineText, 64, 22, 0.92);

  return (
    <header>
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Top double-rule dateline strip */}
        <div className="gz-news-topstrip">
          <div className="flex items-center gap-2">
            <span>{config.topLeftBrand}</span>
            <FourPointStar className="h-2.5 w-2.5" />
            <span className="h-3.5 w-[1.5px] bg-[#141414]" aria-hidden="true" />
            <span>{config.topLeftCampus}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span>{config.issueLabel}</span>
            <span className="h-3.5 w-[1.5px] bg-[#141414]" aria-hidden="true" />
            <span>{config.dateLine}</span>
          </div>
        </div>

        {/* Masthead row: GenZone logo · ✦ THE GENZONE TIMES ✦ · right spacer */}
        <div className="gz-news-masthead-row">
          <MastheadLogoMark />

          <div ref={mastheadFit.wrapRef} className="flex min-w-0 items-center justify-center gap-2 sm:gap-4">
            <FourPointStar className="hidden h-4 w-4 sm:block md:h-5 md:w-5" />
            <h2
              ref={mastheadFit.textRef}
              className="gz-news-masthead-title"
              style={{
                fontFamily: fontFamilyFor(config.mastheadFont),
                fontSize: mastheadFit.fontSizePx ? `${mastheadFit.fontSizePx}px` : mastheadFit.fallbackSize,
              }}
            >
              {config.mastheadTitle}
            </h2>
            <FourPointStar className="hidden h-4 w-4 sm:block md:h-5 md:w-5" />
          </div>

          <div className="hidden w-12 shrink-0 flex-col items-end font-mono text-[10px] font-bold uppercase leading-tight tracking-wider text-[#262626] sm:flex md:w-20">
            <span>PRINT</span>
            <span>ARCHIVE</span>
          </div>
        </div>

        {/* Tagline ribbon */}
        <div className="gz-news-subribbon">
          <span>{config.subRibbon}</span>
        </div>
      </motion.div>

      {/* Massive full-width banner headline flanked by double horizontal rules */}
      <motion.div
        ref={bannerFit.wrapRef}
        initial={reduceMotion ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.42, delay: reduceMotion ? 0 : 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="gz-news-banner-wrap"
      >
        <span className="gz-news-double-rule" aria-hidden="true" />
        <p
          ref={bannerFit.textRef}
          className="gz-news-banner-headline font-bold"
          style={{
            fontFamily: fontFamilyFor(config.headlineFont),
            fontSize: bannerFit.fontSizePx ? `${bannerFit.fontSizePx}px` : bannerFit.fallbackSize,
          }}
        >
          {headlineText}
        </p>
        <span className="gz-news-double-rule" aria-hidden="true" />
      </motion.div>
    </header>
  );
}
