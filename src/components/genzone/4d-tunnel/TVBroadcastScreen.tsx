import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSiteConfig } from "@/lib/config-context";
import { resolveScene2TvConfig, type TvChannelConfig } from "@/lib/siteConfigResolvers";

export interface TVStepSignal {
  seq: number;
  dir: 1 | -1;
}

export interface TVBroadcastScreenProps {
  isPoweredOff?: boolean;
  isUserPaused?: boolean;
  loopActive?: boolean;
  reduceMotion?: boolean;
  stepSignal?: TVStepSignal | null;
}

/** TV screen aperture is ~1.635:1; narrower assets (posters, 4:3, 1:1, portrait) render uncropped. */
const WIDE_FLUID_RATIO_THRESHOLD = 1.55;
/** Brief CRT RGB chromatic glitch & flicker burst duration (ms). */
const RGB_GLITCH_DURATION_MS = 480;
/** Calm interval between periodic micro-glitch pulses while showing the poster (ms). */
const RGB_GLITCH_INTERVAL_MS = 5800;

function isDefaultFluidAsset(url: string): boolean {
  return url.includes("tv-fluid-bg");
}

/**
 * Interactive CRT broadcast screen:
 * - Wide landscape fluid/banner artwork (>= 1.55:1) fills edge-to-edge with subtle sway.
 * - Posters / square / portrait uploads (< 1.55:1) show fully uncropped (`object-contain`)
 *   over a color-matched ambient blurred backdrop so edges and text are never cut off.
 */
export function TVBroadcastScreen({
  isPoweredOff = false,
  isUserPaused = false,
  loopActive = true,
  reduceMotion = false,
  stepSignal = null,
}: TVBroadcastScreenProps) {
  const siteConfig = useSiteConfig();
  const tvConfig = resolveScene2TvConfig(siteConfig);
  const channels: readonly TvChannelConfig[] = tvConfig.channels;

  const [channelIdx, setChannelIdx] = useState(0);
  const [osdVisible, setOsdVisible] = useState(false);
  const [fitMode, setFitMode] = useState<"cover" | "contain">(() =>
    isDefaultFluidAsset(tvConfig.fluidImageUrl) ? "cover" : "contain",
  );
  const [glitchSeq, setGlitchSeq] = useState(0);
  const [isGlitching, setIsGlitching] = useState(false);
  const lastSeqRef = useRef<number>(stepSignal?.seq ?? 0);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const glitchTimerRef = useRef<number | null>(null);

  const canGlitch = loopActive && !isPoweredOff && !isUserPaused && !reduceMotion;

  const triggerGlitch = useCallback(() => {
    if (!canGlitch) return;
    if (glitchTimerRef.current !== null) {
      window.clearTimeout(glitchTimerRef.current);
    }
    setGlitchSeq((n) => n + 1);
    setIsGlitching(true);
    glitchTimerRef.current = window.setTimeout(() => {
      setIsGlitching(false);
      glitchTimerRef.current = null;
    }, RGB_GLITCH_DURATION_MS + 40);
  }, [canGlitch]);

  useEffect(() => {
    return () => {
      if (glitchTimerRef.current !== null) {
        window.clearTimeout(glitchTimerRef.current);
      }
    };
  }, []);

  // Trigger a short RGB glitch burst on activation/power-on and gently every ~5.8s while showing
  useEffect(() => {
    if (!canGlitch) {
      setIsGlitching(false);
      return;
    }
    const introTimer = window.setTimeout(triggerGlitch, 220);
    const interval = window.setInterval(triggerGlitch, RGB_GLITCH_INTERVAL_MS);
    return () => {
      window.clearTimeout(introTimer);
      window.clearInterval(interval);
    };
  }, [canGlitch, triggerGlitch]);

  const measureImageFit = useCallback((el: HTMLImageElement | null) => {
    if (!el || el.naturalWidth <= 0 || el.naturalHeight <= 0) return;
    const ratio = el.naturalWidth / el.naturalHeight;
    setFitMode(ratio >= WIDE_FLUID_RATIO_THRESHOLD ? "cover" : "contain");
  }, []);

  useEffect(() => {
    setFitMode(isDefaultFluidAsset(tvConfig.fluidImageUrl) ? "cover" : "contain");
    if (imgRef.current?.complete) {
      measureImageFit(imgRef.current);
    }
  }, [tvConfig.fluidImageUrl, measureImageFit]);

  useEffect(() => {
    if (!stepSignal || stepSignal.seq === lastSeqRef.current) return;
    lastSeqRef.current = stepSignal.seq;
    setChannelIdx((prev) => (prev + stepSignal.dir + channels.length) % channels.length);
    setOsdVisible(true);
    triggerGlitch();
    const timer = window.setTimeout(() => setOsdVisible(false), 1600);
    return () => window.clearTimeout(timer);
  }, [stepSignal, channels.length, triggerGlitch]);

  const active = channels[channelIdx % channels.length] ?? channels[0]!;
  const isPoster = fitMode === "contain";
  const animateFluid = !isPoster && loopActive && !isUserPaused && !isPoweredOff && !reduceMotion;
  const channelFilterStyle =
    channelIdx === 0
      ? undefined
      : {
          filter: active.filter,
          transition: "filter 0.35s ease",
        };

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#06060b] select-none"
      data-tv-channel={active.code}
      data-tv-paused={isUserPaused ? "true" : "false"}
      data-tv-off={isPoweredOff ? "true" : "false"}
      data-tv-fit={fitMode}
      data-tv-glitch={isGlitching ? "true" : "false"}
    >
      {isPoster ? (
        <div
          className="absolute inset-0"
          style={{
            opacity: isPoweredOff ? 0 : 1,
            transition: "opacity 0.28s ease",
          }}
        >
          {/* Ambient blurred fill matching poster colors so there are no harsh black bars */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div className="h-full w-full scale-110 blur-xl brightness-[0.42] saturate-125">
              <img
                src={tvConfig.fluidImageUrl}
                alt=""
                loading="eager"
                decoding="async"
                draggable={false}
                className="h-full w-full object-cover"
                style={channelFilterStyle}
              />
            </div>
          </div>
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{ background: active.tint }}
          />
          {/* Full uncropped poster centered cleanly inside the CRT glass bevel */}
          <div
            className={`relative z-10 flex h-full w-full items-center justify-center p-2 sm:p-2.5 s2tv-poster-base ${isGlitching ? "is-rgb-glitching" : ""}`}
          >
            <img
              ref={imgRef}
              src={tvConfig.fluidImageUrl}
              alt="GenZone broadcast display"
              loading="eager"
              decoding="async"
              draggable={false}
              onLoad={(e) => measureImageFit(e.currentTarget)}
              className="max-h-full max-w-full rounded-[4px] object-contain shadow-[0_6px_28px_rgba(0,0,0,0.65)]"
              style={channelFilterStyle}
            />
          </div>

          {/* Ephemeral RGB chromatic split ghosts & tracking bar during short glitch bursts */}
          {isGlitching && (
            <div key={`ghost-${glitchSeq}`} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
              <div className="absolute inset-0 flex items-center justify-center p-2 sm:p-2.5">
                <img
                  src={tvConfig.fluidImageUrl}
                  alt=""
                  draggable={false}
                  className="max-h-full max-w-full rounded-[4px] object-contain s2tv-rgb-ghost s2tv-rgb-ghost--red"
                />
              </div>
              <div className="absolute inset-0 flex items-center justify-center p-2 sm:p-2.5">
                <img
                  src={tvConfig.fluidImageUrl}
                  alt=""
                  draggable={false}
                  className="max-h-full max-w-full rounded-[4px] object-contain s2tv-rgb-ghost s2tv-rgb-ghost--cyan"
                />
              </div>
              <div className="s2tv-glitch-bar" />
            </div>
          )}
        </div>
      ) : (
        /* Flowing RGB liquid artwork layer */
        <motion.div
          aria-hidden="true"
          className={`absolute inset-0 s2tv-poster-base ${isGlitching ? "is-rgb-glitching" : ""}`}
          animate={
            animateFluid
              ? {
                  scale: [1.05, 1.11, 1.07, 1.05],
                  x: ["0%", "-1.6%", "1.4%", "0%"],
                  y: ["0%", "1.2%", "-1.4%", "0%"],
                }
              : { scale: 1.05, x: "0%", y: "0%" }
          }
          transition={
            animateFluid
              ? { duration: 11, repeat: Infinity, ease: "easeInOut" }
              : { duration: 0.35 }
          }
          style={{
            opacity: isPoweredOff ? 0 : 1,
            transition: "opacity 0.28s ease",
          }}
        >
          <img
            ref={imgRef}
            src={tvConfig.fluidImageUrl}
            alt="Neon RGB fluid broadcast display"
            width={1408}
            height={768}
            loading="eager"
            decoding="async"
            onLoad={(e) => measureImageFit(e.currentTarget)}
            className="h-full w-full object-cover"
            style={channelFilterStyle}
          />
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{ background: active.tint }}
          />
        </motion.div>
      )}

      {!isPoster && isGlitching && (
        <div key={`fluid-ghost-${glitchSeq}`} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
          <img
            src={tvConfig.fluidImageUrl}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover s2tv-rgb-ghost s2tv-rgb-ghost--red"
          />
          <img
            src={tvConfig.fluidImageUrl}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover s2tv-rgb-ghost s2tv-rgb-ghost--cyan"
          />
          <div className="s2tv-glitch-bar" />
        </div>
      )}

      <div className="s2tv-fluid-scrim pointer-events-none" aria-hidden="true" />
      <div className="s2tv-crt-scanlines" aria-hidden="true" />
      <div className="s2tv-crt-reflection" aria-hidden="true" />
      <div className="s2tv-crt-vignette" aria-hidden="true" />

      {/* Subtle transient CRT channel / pause OSD in top-left corner */}
      {!isPoweredOff && (osdVisible || isUserPaused) && (
        <div
          aria-live="polite"
          className="pointer-events-none absolute left-3 top-3 z-20 rounded bg-black/70 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#7dff9e] shadow-[0_0_12px_rgba(0,0,0,0.65)]"
        >
          {isUserPaused ? `PAUSED · ${active.code}` : `${active.code} · ${active.label}`}
        </div>
      )}
    </div>
  );
}
