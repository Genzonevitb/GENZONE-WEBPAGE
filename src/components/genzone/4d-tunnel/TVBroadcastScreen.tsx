import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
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

/**
 * Pure interactive RGB fluid CRT visual screen (no message cards inside the TV;
 * panel member quotes now live directly as graffiti on the concrete walls).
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
  const lastSeqRef = useRef<number>(stepSignal?.seq ?? 0);

  useEffect(() => {
    if (!stepSignal || stepSignal.seq === lastSeqRef.current) return;
    lastSeqRef.current = stepSignal.seq;
    setChannelIdx((prev) => (prev + stepSignal.dir + channels.length) % channels.length);
    setOsdVisible(true);
    const timer = window.setTimeout(() => setOsdVisible(false), 1600);
    return () => window.clearTimeout(timer);
  }, [stepSignal, channels.length]);

  const active = channels[channelIdx % channels.length] ?? channels[0]!;
  const animateFluid = loopActive && !isUserPaused && !isPoweredOff && !reduceMotion;

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#06060b] select-none"
      data-tv-channel={active.code}
      data-tv-paused={isUserPaused ? "true" : "false"}
      data-tv-off={isPoweredOff ? "true" : "false"}
    >
      {/* Flowing RGB liquid artwork layer */}
      <motion.div
        aria-hidden="true"
        className="absolute inset-0"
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
          src={tvConfig.fluidImageUrl}
          alt="Neon RGB fluid broadcast display"
          width={1408}
          height={768}
          loading="eager"
          decoding="async"
          className="h-full w-full object-cover"
          style={
            channelIdx === 0
              ? undefined
              : {
                  filter: active.filter,
                  transition: "filter 0.35s ease",
                }
          }
        />
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{ background: active.tint }}
        />
      </motion.div>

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
