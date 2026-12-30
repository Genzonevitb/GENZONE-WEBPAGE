import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { useSiteConfig } from "@/lib/config-context";
import {
  resolvePanelEditorialConfig,
  type PanelEditorialConfig,
} from "@/lib/siteConfigResolvers";
import "./editorialPanel.css";

export interface EditorialPanelMember {
  id: string;
  name: string;
  role: string;
  department?: string | null;
  team?: string | null;
  year_batch?: string | null;
  bio?: string | null;
  quote?: string | null;
  portrait_url: string | null;
  focal_point?: string | null;
  accent: string;
  sort_order: number;
  subMembers?: EditorialPanelMember[];
  [key: string]: unknown;
}

export interface EditorialPanelProps {
  members: EditorialPanelMember[];
  label: string;
  heading: string;
  onOpenMember: (member: EditorialPanelMember, initialIndex?: number) => void;
}

function safePortraitUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return null;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "GZ";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] || ""}${parts[parts.length - 1]![0] || ""}`.toUpperCase();
}

function scrambleAnagram(source: string, lockCount: number, tick: number): string {
  const chars = Array.from(source);
  const unlockedIndices: number[] = [];
  const pool: string[] = [];

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i]!;
    if (i >= lockCount && ch !== " " && ch !== "·" && ch !== "/") {
      unlockedIndices.push(i);
      pool.push(ch);
    }
  }

  // Rotate / permute the remaining multiset of characters without allocating external noise chars
  const n = pool.length;
  if (n > 1) {
    for (let i = n - 1; i > 0; i -= 1) {
      const j = (i * 7 + tick * 13 + i * i) % (i + 1);
      const tmp = pool[i]!;
      pool[i] = pool[j]!;
      pool[j] = tmp;
    }
  }

  for (let k = 0; k < unlockedIndices.length; k += 1) {
    chars[unlockedIndices[k]!] = pool[k]!;
  }
  return chars.join("");
}

function useRevealOnce<T extends HTMLElement>(reduceMotion: boolean) {
  const ref = useRef<T | null>(null);
  const [revealed, setRevealed] = useState(reduceMotion);
  const [settled, setSettled] = useState(reduceMotion);

  useEffect(() => {
    if (reduceMotion) {
      setRevealed(true);
      setSettled(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setRevealed(true);
      setSettled(true);
      return;
    }

    let settleTimer: number | null = null;
    const obs = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || !entry.isIntersecting) return;
        setRevealed(true);
        obs.disconnect();
        settleTimer = window.setTimeout(() => {
          setSettled(true);
        }, 900);
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    obs.observe(el);

    return () => {
      obs.disconnect();
      if (settleTimer !== null) window.clearTimeout(settleTimer);
    };
  }, [reduceMotion]);

  return { ref, revealed, settled };
}

interface AnagramTextProps {
  text: string;
  active: boolean;
  tone: "green" | "blue";
  delayMs?: number;
  reduceMotion: boolean;
  className?: string;
}

function AnagramText({
  text,
  active,
  tone,
  delayMs = 0,
  reduceMotion,
  className = "",
}: AnagramTextProps) {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const [settled, setSettled] = useState(reduceMotion);

  useEffect(() => {
    if (reduceMotion) {
      if (spanRef.current) spanRef.current.textContent = text;
      setSettled(true);
      return;
    }
    if (!active) return;

    const isMobileCoarse =
      typeof window !== "undefined" &&
      (window.innerWidth <= 768 ||
        (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches));
    if (isMobileCoarse) {
      // Skip multi-card rAF textContent churn on mobile scroll; keep fast color settle
      if (spanRef.current) spanRef.current.textContent = text;
      const timer = window.setTimeout(() => setSettled(true), Math.min(260, delayMs + 140));
      return () => window.clearTimeout(timer);
    }

    let rafId = 0;
    let timerId: number | null = null;
    let tick = 0;
    let lastStepTs = 0;
    const totalLen = Array.from(text).length;
    const durationMs = 620;

    const begin = () => {
      const startTs = performance.now();
      const step = (now: number) => {
        const elapsed = now - startTs;
        const p = Math.min(1, elapsed / durationMs);
        if (p >= 1) {
          if (spanRef.current) spanRef.current.textContent = text;
          setSettled(true);
          return;
        }
        rafId = requestAnimationFrame(step);
        if (now - lastStepTs < 42) return;
        lastStepTs = now;
        tick += 1;
        const locked = Math.floor(p * totalLen);
        if (spanRef.current) {
          spanRef.current.textContent = scrambleAnagram(text, locked, tick);
        }
      };
      rafId = requestAnimationFrame(step);
    };

    if (delayMs > 0) {
      timerId = window.setTimeout(begin, delayMs);
    } else {
      begin();
    }

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      if (rafId !== 0) cancelAnimationFrame(rafId);
    };
  }, [active, delayMs, reduceMotion, text]);

  return (
    <span
      ref={spanRef}
      aria-label={text}
      className={`ep-anagram ${
        tone === "green" ? "ep-anagram-green" : "ep-anagram-blue"
      } ${settled ? "is-settled" : ""} ${className}`}
    >
      {text}
    </span>
  );
}

interface DualCurtainProps {
  tone: "green" | "blue";
  revealed: boolean;
  settled: boolean;
  delayMs?: number;
  className?: string;
  children: React.ReactNode;
}

function DualCurtainBox({
  tone,
  revealed,
  settled,
  delayMs = 0,
  className = "",
  children,
}: DualCurtainProps) {
  return (
    <div
      className={`ep-curtain-frame ${revealed ? "is-revealed" : ""} ${
        settled ? "is-settled" : ""
      } ${className}`}
    >
      {children}
      <div
        className={`ep-curtain ep-curtain-accent ${
          tone === "green" ? "is-green" : "is-blue"
        }`}
        style={delayMs > 0 ? { transitionDelay: `${delayMs + 130}ms` } : undefined}
        aria-hidden="true"
      />
      <div
        className="ep-curtain ep-curtain-dark"
        style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
        aria-hidden="true"
      />
    </div>
  );
}

function clampFocalY(focal: string, maxY: number): string {
  const m = focal.match(/^(\S+)\s+(\d+(?:\.\d+)?)%$/);
  if (!m) return `50% ${maxY}%`;
  const y = Math.min(parseFloat(m[2]!), maxY);
  return `${m[1]} ${y}%`;
}

function PortraitMedia({
  member,
  tone,
  className = "",
  maxFocalY,
}: {
  member: EditorialPanelMember;
  tone: "green" | "blue";
  className?: string;
  maxFocalY?: number;
}) {
  const src = safePortraitUrl(member.portrait_url);
  if (!src) {
    return (
      <div className={`ep-monogram-plate ${className}`}>
        <span
          className="font-display text-3xl sm:text-4xl font-black tracking-tight"
          style={{ color: tone === "green" ? "#00d25b" : "#00c4ff" }}
        >
          {getInitials(member.name)}
        </span>
        <span className="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] text-white/45">
          {member.role || "GENZONE"}
        </span>
      </div>
    );
  }
  const rawFocal = (member.focal_point || "").trim();
  const baseFocal =
    !rawFocal || rawFocal === "50% 50%" || rawFocal === "center" || rawFocal === "center center"
      ? "50% 16%"
      : rawFocal;
  const resolvedFocal = maxFocalY !== undefined ? clampFocalY(baseFocal, maxFocalY) : baseFocal;
  return (
    <img
      src={src}
      alt={member.name}
      loading="lazy"
      decoding="async"
      style={{ objectPosition: resolvedFocal }}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}

function FacultyCard({
  member,
  index,
  reduceMotion,
  panelCfg,
  onOpen,
}: {
  member: EditorialPanelMember;
  index: number;
  reduceMotion: boolean;
  panelCfg: PanelEditorialConfig;
  onOpen: () => void;
}) {
  const { ref, revealed, settled } = useRevealOnce<HTMLButtonElement>(reduceMotion);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      aria-label={`Open 3D ID Card for ${member.name}`}
      className="ep-faculty-card group"
    >
      <DualCurtainBox
        tone="green"
        revealed={revealed}
        settled={settled}
        delayMs={index * 110}
        className="ep-faculty-media"
      >
        <PortraitMedia member={member} tone="green" className="transition-transform duration-500 group-hover:scale-105" />
      </DualCurtainBox>

      <div className="ep-faculty-body">
        <div>
          <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#00d25b]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00d25b]" />
            {member.role || "Faculty Coordinator"}
          </span>
          <h3 className="mt-2.5 font-display text-xl sm:text-2xl md:text-3xl font-black uppercase leading-[1.02]">
            <AnagramText
              text={member.name}
              active={revealed}
              tone="green"
              delayMs={index * 110 + 180}
              reduceMotion={reduceMotion}
            />
          </h3>
          {(member.department || member.quote) && (
            <p className="mt-2.5 line-clamp-3 font-sans text-xs sm:text-sm text-white/65 leading-relaxed">
              {member.quote ? `“${member.quote}”` : member.department}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-white/55">
          <span>{panelCfg.facultyLocationTag}</span>
          <span className="text-[#00d25b] transition-transform duration-300 group-hover:translate-x-1">
            {panelCfg.facultyCtaLabel} →
          </span>
        </div>
      </div>
    </button>
  );
}

function CorePanelCard({
  member,
  index,
  reduceMotion,
  onOpen,
}: {
  member: EditorialPanelMember;
  index: number;
  reduceMotion: boolean;
  onOpen: () => void;
}) {
  const { ref, revealed, settled } = useRevealOnce<HTMLButtonElement>(reduceMotion);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onOpen}
      aria-label={`Open 3D ID Card for ${member.name}`}
      className="ep-core-card group"
    >
      <DualCurtainBox
        tone="blue"
        revealed={revealed}
        settled={settled}
        delayMs={(index % 3) * 95}
        className="ep-core-portrait"
      >
        <PortraitMedia member={member} tone="blue" className="transition-transform duration-500 group-hover:scale-105" />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#050505]/90 to-transparent"
          aria-hidden="true"
        />
      </DualCurtainBox>

      <div className="ep-core-meta">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#00c4ff]">
            {member.role}
          </span>
          <span className="font-mono text-[10px] text-white/40 group-hover:text-[#00c4ff]">
            ↗
          </span>
        </div>
        <h3 className="font-display text-xl sm:text-2xl font-black uppercase leading-tight tracking-tight">
          <AnagramText
            text={member.name}
            active={revealed}
            tone="blue"
            delayMs={(index % 3) * 95 + 160}
            reduceMotion={reduceMotion}
          />
        </h3>
        {(member.department || member.year_batch) && (
          <p className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-white/50">
            {[member.department, member.year_batch].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
    </button>
  );
}

function TeamSplitCard({
  teamCard,
  index,
  reduceMotion,
  panelCfg,
  onOpenMember,
}: {
  teamCard: EditorialPanelMember;
  index: number;
  reduceMotion: boolean;
  panelCfg: PanelEditorialConfig;
  onOpenMember: (member: EditorialPanelMember, initialIndex: number) => void;
}) {
  const { ref, revealed, settled } = useRevealOnce<HTMLDivElement>(reduceMotion);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const subMembers = teamCard.subMembers ?? [];
  const hasThreeSlices = subMembers.length >= 3;
  const lead = subMembers[0] ?? teamCard;
  const coLead = subMembers.length > 1 ? subMembers[1]! : null;
  const thirdLead = subMembers.length > 2 ? subMembers[2]! : null;

  return (
    <div ref={ref} className="ep-team-card">
      <div className="ep-team-top">
        <div className="min-w-0">
          <h3 className="font-display text-sm sm:text-[15px] font-black uppercase tracking-tight leading-snug">
            <AnagramText
              text={teamCard.name}
              active={revealed}
              tone="blue"
              delayMs={(index % 3) * 75 + 90}
              reduceMotion={reduceMotion}
            />
          </h3>
        </div>
        <span className="shrink-0 rounded-full border border-[#00c4ff]/35 bg-[#00c4ff]/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#00c4ff]">
          {hasThreeSlices
            ? `${subMembers.length} ${panelCfg.leadBadgeLabel}S`
            : coLead
              ? `${panelCfg.leadBadgeLabel} / ${panelCfg.coLeadBadgeLabel}`
              : panelCfg.leadBadgeLabel}
        </span>
      </div>

      <DualCurtainBox
        tone="blue"
        revealed={revealed}
        settled={settled}
        delayMs={(index % 3) * 75}
      >
        <div
          className={`ep-zigzag-stage ${hoverIdx !== null ? "has-hover" : ""}`}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {hasThreeSlices && thirdLead && coLead ? (
            [lead, coLead, thirdLead].map((person, sIdx) => (
              <button
                key={person.id || sIdx}
                type="button"
                onClick={() => onOpenMember(teamCard, sIdx)}
                onMouseEnter={() => setHoverIdx(sIdx)}
                onFocus={() => setHoverIdx(sIdx)}
                onBlur={() => setHoverIdx(null)}
                aria-label={`Open 3D ID Card for ${person.name} (${person.role || (sIdx === 0 ? "Lead" : "Co-Lead")})`}
                className={`ep-half-btn ep-tri-${sIdx} ${hoverIdx === sIdx ? "is-focused-slice" : ""}`}
              >
                <div className={`ep-tri-img-${sIdx}`}>
                  <PortraitMedia member={person} tone="blue" className="ep-half-photo" />
                </div>
                <div className="ep-half-scrim" aria-hidden="true" />
                <div className={`ep-tri-caption-${sIdx}`}>
                  <span className="block font-mono text-[8px] sm:text-[9px] font-semibold uppercase tracking-[0.12em] text-[#00c4ff]">
                    {sIdx === 0 ? panelCfg.leadBadgeLabel : panelCfg.coLeadBadgeLabel}
                  </span>
                  <span className="block truncate font-display text-xs sm:text-sm font-black uppercase leading-tight text-white">
                    <AnagramText
                      text={person.name}
                      active={revealed}
                      tone="blue"
                      delayMs={(index % 3) * 75 + 180 + sIdx * 40}
                      reduceMotion={reduceMotion}
                    />
                  </span>
                </div>
              </button>
            ))
          ) : coLead ? (
            <>
              {/* Left Half: Lead */}
              <button
                type="button"
                onClick={() => onOpenMember(teamCard, 0)}
                onMouseEnter={() => setHoverIdx(0)}
                onFocus={() => setHoverIdx(0)}
                onBlur={() => setHoverIdx(null)}
                aria-label={`Open 3D ID Card for ${lead.name} (${lead.role || "Lead"})`}
                className={`ep-half-btn ep-half-left ${hoverIdx === 0 ? "is-focused-slice" : ""}`}
              >
                <div className="ep-half-img-left">
                  <PortraitMedia member={lead} tone="blue" className="ep-half-photo" />
                </div>
                <div className="ep-half-scrim" aria-hidden="true" />
                <div className="ep-half-caption-left">
                  <span className="block font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#00c4ff]">
                    {panelCfg.leadBadgeLabel}
                  </span>
                  <span className="block truncate font-display text-sm sm:text-base font-black uppercase leading-tight text-white">
                    <AnagramText
                      text={lead.name}
                      active={revealed}
                      tone="blue"
                      delayMs={(index % 3) * 75 + 200}
                      reduceMotion={reduceMotion}
                    />
                  </span>
                </div>
              </button>

              {/* Right Half: Co-Lead */}
              <button
                type="button"
                onClick={() => onOpenMember(teamCard, 1)}
                onMouseEnter={() => setHoverIdx(1)}
                onFocus={() => setHoverIdx(1)}
                onBlur={() => setHoverIdx(null)}
                aria-label={`Open 3D ID Card for ${coLead.name} (${coLead.role || "Co-Lead"})`}
                className={`ep-half-btn ep-half-right ${hoverIdx === 1 ? "is-focused-slice" : ""}`}
              >
                <div className="ep-half-img-right">
                  <PortraitMedia member={coLead} tone="blue" className="ep-half-photo" />
                </div>
                <div className="ep-half-scrim" aria-hidden="true" />
                <div className="ep-half-caption-right">
                  <span className="block font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#00c4ff]">
                    {panelCfg.coLeadBadgeLabel}
                  </span>
                  <span className="block truncate font-display text-sm sm:text-base font-black uppercase leading-tight text-white">
                    <AnagramText
                      text={coLead.name}
                      active={revealed}
                      tone="blue"
                      delayMs={(index % 3) * 75 + 240}
                      reduceMotion={reduceMotion}
                    />
                  </span>
                </div>
              </button>
            </>
          ) : (
            /* Single Lead (no Co-Lead in admin) -> full-width portrait without partition */
            <button
              type="button"
              onClick={() => onOpenMember(teamCard, 0)}
              aria-label={`Open 3D ID Card for ${lead.name} (${lead.role || "Lead"})`}
              className="ep-single-btn"
            >
              <PortraitMedia member={lead} tone="blue" className="ep-half-photo" maxFocalY={14} />
              <div className="ep-half-scrim" aria-hidden="true" />
              <div className="ep-single-caption">
                <span className="block font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#00c4ff]">
                  {panelCfg.leadBadgeLabel}
                </span>
                <span className="block truncate font-display text-sm sm:text-base font-black uppercase leading-tight text-white">
                  <AnagramText
                    text={lead.name}
                    active={revealed}
                    tone="blue"
                    delayMs={(index % 3) * 75 + 200}
                    reduceMotion={reduceMotion}
                  />
                </span>
              </div>
            </button>
          )}
        </div>
      </DualCurtainBox>
    </div>
  );
}

function KineticHeroHeading({
  label,
  heading,
  reduceMotion,
}: {
  label: string;
  heading: string;
  reduceMotion: boolean;
}) {
  const { ref, revealed, settled } = useRevealOnce<HTMLDivElement>(reduceMotion);
  const words = useMemo(
    () => heading.trim().split(/\s+/).filter(Boolean),
    [heading],
  );
  const lastIdx = words.length - 1;

  return (
    <header
      ref={ref}
      className={`ep-panel-hero ${revealed ? "is-revealed" : ""} ${settled ? "is-settled" : ""}`}
    >
      <div className="ep-eyebrow text-[#00c4ff] mb-3">
        <span className="ep-dot ep-dot-blue" />
        <span>{label.toUpperCase()}</span>
      </div>
      <h2 className="ep-hero-headline" aria-label={heading}>
        {words.map((word, wIdx) => {
          const isAccent = wIdx === lastIdx;
          return (
            <span key={`${wIdx}-${word}`} className="ep-word-mask">
              <span
                className="ep-word-inner"
                style={
                  reduceMotion ? undefined : { transitionDelay: `${wIdx * 55}ms` }
                }
              >
                {isAccent ? (
                  <AnagramText
                    text={word}
                    active={revealed}
                    tone="blue"
                    delayMs={wIdx * 55 + 90}
                    reduceMotion={reduceMotion}
                    className="ep-hero-accent-word"
                  />
                ) : (
                  word
                )}
              </span>
            </span>
          );
        })}
      </h2>
    </header>
  );
}

export function EditorialPanel({
  members,
  label,
  heading,
  onOpenMember,
}: EditorialPanelProps) {
  const reduceMotion = Boolean(useReducedMotion());
  const siteConfig = useSiteConfig();
  const panelCfg = resolvePanelEditorialConfig(siteConfig);

  const { faculty, corePanel, teamCards } = useMemo(() => {
    const fac: EditorialPanelMember[] = [];
    const core: EditorialPanelMember[] = [];
    const teams: EditorialPanelMember[] = [];

    for (const m of members) {
      const roleLow = (m.role || "").toLowerCase();
      const deptLow = (m.department || "").toLowerCase();
      if (roleLow.includes("faculty") || deptLow.includes("faculty")) {
        fac.push(m);
      } else if (Array.isArray(m.subMembers) && m.subMembers.length > 0) {
        teams.push(m);
      } else {
        core.push(m);
      }
    }

    return { faculty: fac, corePanel: core, teamCards: teams };
  }, [members]);

  return (
    <section
      id="panel"
      aria-label={`${label} — ${heading}`}
      className="ep-section scroll-mt-14"
    >
      {/* Seamless single electric hairline bridging Gallery bottom into the Panel hero */}
      <div className="ep-top-bridge" aria-hidden="true">
        <div className="ep-top-hairline" />
      </div>

      {/* Visually hidden full directory list for accessibility & SEO */}
      <ul className="sr-only" aria-label="Panel directory">
        {members.map((m) => (
          <li key={m.id}>
            {m.name} — {m.role}
          </li>
        ))}
      </ul>

      <div className="ep-container">
        {/* TOP KINETIC REVEAL HERO: "The people behind the noise." */}
        <KineticHeroHeading label={label} heading={heading} reduceMotion={reduceMotion} />

        {/* 1. FACULTY COORDINATORS — SIGNAL GREEN (#00d25b) */}
        {faculty.length > 0 && (
          <div className="ep-group" data-panel-group="faculty">
            <div className="ep-group-bar">
              <div className="ep-eyebrow text-[#00d25b]">
                <span className="ep-dot ep-dot-green" />
                <span>{panelCfg.facultyKicker}</span>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">
                {String(faculty.length).padStart(2, "0")} {panelCfg.facultyCountSuffix}
              </span>
            </div>

            <div className="ep-faculty-grid">
              {faculty.map((m, idx) => (
                <FacultyCard
                  key={m.id}
                  member={m}
                  index={idx}
                  reduceMotion={reduceMotion}
                  panelCfg={panelCfg}
                  onOpen={() => onOpenMember(m, 0)}
                />
              ))}
            </div>
          </div>
        )}

        {/* 2. EXECUTIVE PANEL (CORE PANEL) — ELECTRIC BLUE (#00c4ff) */}
        {corePanel.length > 0 && (
          <div className="ep-group scroll-mt-24" data-panel-group="core">
            <div className="ep-group-bar">
              <div>
                <div className="ep-eyebrow text-[#00c4ff]">
                  <span className="ep-dot ep-dot-blue" />
                  <span>{panelCfg.coreKicker}</span>
                </div>
                <h2 className="ep-heading mt-3">{panelCfg.coreHeading}</h2>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">
                {String(corePanel.length).padStart(2, "0")} {panelCfg.coreCountSuffix}
              </span>
            </div>

            <div className="ep-core-grid">
              {corePanel.map((m, idx) => (
                <CorePanelCard
                  key={m.id}
                  member={m}
                  index={idx}
                  reduceMotion={reduceMotion}
                  onOpen={() => onOpenMember(m, 0)}
                />
              ))}
            </div>
          </div>
        )}

        {/* 3. TEAM LEADS — ELECTRIC BLUE (#00c4ff) */}
        {teamCards.length > 0 && (
          <div className="ep-group mb-0 scroll-mt-24" data-panel-group="teams">
            <div className="ep-group-bar">
              <div>
                <div className="ep-eyebrow text-[#00c4ff]">
                  <span className="ep-dot ep-dot-blue" />
                  <span>{panelCfg.teamsKicker}</span>
                </div>
                <h2 className="ep-heading mt-3">{panelCfg.teamsHeading}</h2>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">
                {String(teamCards.length).padStart(2, "0")} {panelCfg.teamsCountSuffix}
              </span>
            </div>

            <div className="ep-teams-grid">
              {teamCards.map((teamCard, idx) => (
                <TeamSplitCard
                  key={teamCard.id}
                  teamCard={teamCard}
                  index={idx}
                  reduceMotion={reduceMotion}
                  panelCfg={panelCfg}
                  onOpenMember={(card, initialIdx) => onOpenMember(card, initialIdx)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default EditorialPanel;
