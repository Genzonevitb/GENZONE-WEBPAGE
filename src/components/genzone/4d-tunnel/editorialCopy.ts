import { useEffect, useState } from "react";
import { EDITORIAL_TYPE_ENABLED } from "@/components/genzone/scene1/config";
import { useSiteConfig } from "@/lib/config-context";
import { getRuntimeEditorialCopyOverride } from "@/lib/siteConfigResolvers";

export type EditorialCopyOption = "A" | "B";
export type EditorialCopyVariant = EditorialCopyOption | "picked";

interface CopyChoice<T = string> {
  A: T;
  B: T;
  pick: EditorialCopyOption;
}

export interface EditorialCopyOverrideConfig {
  activeVariant?: EditorialCopyVariant;
  scrollCue?: string;
  introSubtitle?: Partial<CopyChoice<string>>;
  slides?: Array<{
    kickerLabel?: Partial<CopyChoice<string>>;
    subhead?: Partial<CopyChoice<string>>;
    fallbackTeaser?: Partial<CopyChoice<string>>;
  }>;
  leadership?: {
    kickerLabel?: Partial<CopyChoice<string>>;
    heading?: Partial<CopyChoice<string>>;
    subtitle?: Partial<CopyChoice<string>>;
    counterMode?: Partial<CopyChoice<"role-fraction" | "plain-count">>;
  };
  gallery?: {
    kickerPrefix?: Partial<CopyChoice<string>>;
    heading?: Partial<CopyChoice<string>>;
    hintMode?: Partial<CopyChoice<"album-first" | "count-first">>;
    ctaLabel?: Partial<CopyChoice<string>>;
  };
}

function getRuntimeOverride(): EditorialCopyOverrideConfig | null {
  return getRuntimeEditorialCopyOverride() as EditorialCopyOverrideConfig | null;
}

export interface EditorialSlideCopy {
  kickerLabel: string;
  subhead: string;
}

export interface EditorialCopyBundle {
  variant: EditorialCopyOption | "mixed";
  introSubtitle: string;
  scrollCue: string;
  slides: readonly EditorialSlideCopy[];
  leadership: {
    kickerLabel: string;
    heading: string;
    subtitle: string;
    formatCounter: (indexZeroBased: number, total: number, roleOrHeading?: string) => string;
  };
  gallery: {
    formatKicker: (albumTitle?: string, adminLabel?: string) => string;
    heading: string;
    formatOpenHint: (albumTitle: string, photoCount: number) => string;
    ctaLabel: string;
  };
  fallbackCardTeasers: readonly string[];
}

/**
 * Single source of truth for hardcoded editorial kickers, subheads, hints, and defaults.
 * Change any slot's `pick` ("A" | "B") to swap the live copy in one line.
 * Existing Supabase `scene2_info_cards` rows stay DB-driven and Admin-editable.
 */
export const EDITORIAL_COPY_CONFIG = {
  introSubtitle: {
    A: "Students building things here.",
    B: "Built by students across campus.",
    pick: "A",
  } satisfies CopyChoice,

  slides: [
    {
      kickerLabel: { A: "About", B: "Who we are", pick: "A" } satisfies CopyChoice,
      subhead: {
        A: "Students who'd rather make things than just attend.",
        B: "Code, film, design, and campus builds under one roof.",
        pick: "A",
      } satisfies CopyChoice,
      fallbackTeaser: {
        A: "Students making creative work together.",
        B: "Design, code, film, and campus builds.",
        pick: "B",
      } satisfies CopyChoice,
    },
    {
      kickerLabel: { A: "Mission", B: "Purpose", pick: "A" } satisfies CopyChoice,
      subhead: {
        A: "Make things worth showing up for.",
        B: "Real projects, workshops, and nights that ship.",
        pick: "A",
      } satisfies CopyChoice,
      fallbackTeaser: {
        A: "Make things worth showing up for.",
        B: "Student projects built past theory.",
        pick: "B",
      } satisfies CopyChoice,
    },
    {
      kickerLabel: { A: "Vision", B: "Direction", pick: "A" } satisfies CopyChoice,
      subhead: {
        A: "Bigger student rooms, louder ideas, fewer limits.",
        B: "A campus studio open to anyone ready to try.",
        pick: "B",
      } satisfies CopyChoice,
      fallbackTeaser: {
        A: "Open studio space across campus.",
        B: "Where student builds go live.",
        pick: "B",
      } satisfies CopyChoice,
    },
    {
      kickerLabel: { A: "How it works", B: "In practice", pick: "B" } satisfies CopyChoice,
      subhead: {
        A: "Workshops, sprints, and showcases students actually run.",
        B: "Pick an idea, find four people, build it by Friday.",
        pick: "B",
      } satisfies CopyChoice,
      fallbackTeaser: {
        A: "Student-led builds and sprints.",
        B: "How projects actually happen.",
        pick: "B",
      } satisfies CopyChoice,
    },
  ],

  leadership: {
    kickerLabel: { A: "People", B: "In their words", pick: "A" } satisfies CopyChoice,
    heading: { A: "Notes from the panel", B: "From the organizers", pick: "B" } satisfies CopyChoice,
    subtitle: {
      A: "Faculty and student organizers.",
      B: "Short notes from campus leads.",
      pick: "B",
    } satisfies CopyChoice,
    counterMode: {
      A: "role-fraction",
      B: "plain-count",
      pick: "B",
    } satisfies CopyChoice<"role-fraction" | "plain-count">,
  },

  gallery: {
    kickerPrefix: { A: "Photo archive", B: "Memories", pick: "B" } satisfies CopyChoice,
    // Confirmed by user: "Ready to stalk us?" in sentence case for default & Option A
    heading: {
      A: "Ready to stalk us?",
      B: "Take a look around.",
      pick: "A",
    } satisfies CopyChoice,
    hintMode: {
      A: "album-first",
      B: "count-first",
      pick: "B",
    } satisfies CopyChoice<"album-first" | "count-first">,
    ctaLabel: { A: "Enter archive", B: "Keep scrolling", pick: "B" } satisfies CopyChoice,
  },
} as const;

function pickValue<T>(choice: CopyChoice<T>, override: EditorialCopyVariant): T {
  if (override === "A" || override === "B") return choice[override];
  return choice[choice.pick];
}

function mergeChoice<T>(base: CopyChoice<T>, ov?: Partial<CopyChoice<T>>): CopyChoice<T> {
  if (!ov || typeof ov !== "object") return base;
  return {
    A: ov.A !== undefined && ov.A !== "" ? ov.A : base.A,
    B: ov.B !== undefined && ov.B !== "" ? ov.B : base.B,
    pick: ov.pick === "A" || ov.pick === "B" ? ov.pick : base.pick,
  };
}

function mergeChoiceStrict<T extends string>(
  base: CopyChoice<T>,
  ov: Partial<CopyChoice<string>> | undefined,
  allowed: readonly T[],
): CopyChoice<T> {
  if (!ov || typeof ov !== "object") return base;
  return {
    A: typeof ov.A === "string" && (allowed as readonly string[]).includes(ov.A) ? (ov.A as T) : base.A,
    B: typeof ov.B === "string" && (allowed as readonly string[]).includes(ov.B) ? (ov.B as T) : base.B,
    pick: ov.pick === "A" || ov.pick === "B" ? ov.pick : base.pick,
  };
}

function resolveDefaultVariant(ov?: EditorialCopyOverrideConfig | null): EditorialCopyVariant {
  const v = ov?.activeVariant;
  if (v === "A" || v === "B" || v === "picked") return v;
  return "picked";
}

/**
 * Resolves transient `?copy=A` / `?copy=B` preview query param (never persisted to storage),
 * falling back to published `editorial.copy.activeVariant` if set.
 */
export function resolveEditorialCopyVariant(override?: EditorialCopyOverrideConfig | null): EditorialCopyVariant {
  const ov = override ?? getRuntimeOverride();
  if (!EDITORIAL_TYPE_ENABLED) return "picked";
  if (typeof window !== "undefined") {
    try {
      const raw = new URLSearchParams(window.location.search).get("copy");
      if (raw) {
        const norm = raw.trim().toUpperCase();
        if (norm === "A") return "A";
        if (norm === "B") return "B";
      }
    } catch {
      // Ignore malformed query string
    }
  }
  return resolveDefaultVariant(ov);
}

export function getEditorialCopy(
  variant?: EditorialCopyVariant,
  override?: EditorialCopyOverrideConfig | null,
): EditorialCopyBundle {
  const ov = override ?? getRuntimeOverride();
  const resolvedVariant = variant ?? resolveEditorialCopyVariant(ov);

  const slides: EditorialSlideCopy[] = EDITORIAL_COPY_CONFIG.slides.map((s, idx) => {
    const ovSlide = Array.isArray(ov?.slides) ? ov.slides[idx] : undefined;
    return {
      kickerLabel: pickValue(mergeChoice(s.kickerLabel, ovSlide?.kickerLabel), resolvedVariant),
      subhead: pickValue(mergeChoice(s.subhead, ovSlide?.subhead), resolvedVariant),
    };
  });

  const counterMode = pickValue(
    mergeChoiceStrict(EDITORIAL_COPY_CONFIG.leadership.counterMode, ov?.leadership?.counterMode, [
      "role-fraction",
      "plain-count",
    ]),
    resolvedVariant,
  );
  const hintMode = pickValue(
    mergeChoiceStrict(EDITORIAL_COPY_CONFIG.gallery.hintMode, ov?.gallery?.hintMode, [
      "album-first",
      "count-first",
    ]),
    resolvedVariant,
  );
  const kickerPrefix = pickValue(
    mergeChoice(EDITORIAL_COPY_CONFIG.gallery.kickerPrefix, ov?.gallery?.kickerPrefix),
    resolvedVariant,
  );

  return {
    variant: resolvedVariant === "picked" ? "mixed" : resolvedVariant,
    introSubtitle: pickValue(mergeChoice(EDITORIAL_COPY_CONFIG.introSubtitle, ov?.introSubtitle), resolvedVariant),
    scrollCue: typeof ov?.scrollCue === "string" ? ov.scrollCue : "",
    slides,
    leadership: {
      kickerLabel: pickValue(
        mergeChoice(EDITORIAL_COPY_CONFIG.leadership.kickerLabel, ov?.leadership?.kickerLabel),
        resolvedVariant,
      ),
      heading: pickValue(
        mergeChoice(EDITORIAL_COPY_CONFIG.leadership.heading, ov?.leadership?.heading),
        resolvedVariant,
      ),
      subtitle: pickValue(
        mergeChoice(EDITORIAL_COPY_CONFIG.leadership.subtitle, ov?.leadership?.subtitle),
        resolvedVariant,
      ),
      formatCounter: (indexZeroBased: number, total: number, roleOrHeading?: string) => {
        const idx = indexZeroBased + 1;
        if (counterMode === "role-fraction") {
          return roleOrHeading ? `${roleOrHeading} (${idx} of ${total})` : `${idx} of ${total}`;
        }
        return `${idx} of ${total}`;
      },
    },
    gallery: {
      formatKicker: (albumTitle?: string, adminLabel?: string) => {
        const cleanedAdmin = adminLabel?.replace(/\/\/+/g, "·").trim();
        const prefix =
          cleanedAdmin && !/^genzone memories$/i.test(cleanedAdmin) ? cleanedAdmin : kickerPrefix;
        return albumTitle ? `${prefix} · ${albumTitle}` : prefix;
      },
      heading: pickValue(
        mergeChoice(EDITORIAL_COPY_CONFIG.gallery.heading, ov?.gallery?.heading),
        resolvedVariant,
      ),
      formatOpenHint: (albumTitle: string, photoCount: number) => {
        const unit = photoCount === 1 ? "photo" : "photos";
        if (hintMode === "album-first") {
          return `Open ${albumTitle} (${photoCount} ${unit})`;
        }
        return `${photoCount} ${unit} · Open gallery`;
      },
      ctaLabel: pickValue(
        mergeChoice(EDITORIAL_COPY_CONFIG.gallery.ctaLabel, ov?.gallery?.ctaLabel),
        resolvedVariant,
      ),
    },
    fallbackCardTeasers: EDITORIAL_COPY_CONFIG.slides.map((s, idx) => {
      const ovSlide = Array.isArray(ov?.slides) ? ov.slides[idx] : undefined;
      return pickValue(mergeChoice(s.fallbackTeaser, ovSlide?.fallbackTeaser), resolvedVariant);
    }),
  };
}

export function useEditorialCopy(): EditorialCopyBundle {
  const siteConfig = useSiteConfig();
  const rawOverride = siteConfig["editorial.copy"];
  const override =
    rawOverride && typeof rawOverride === "object" && !Array.isArray(rawOverride)
      ? (rawOverride as EditorialCopyOverrideConfig)
      : getRuntimeOverride();
  const [urlVariant, setUrlVariant] = useState<EditorialCopyOption | null>(null);

  useEffect(() => {
    const sync = () => {
      if (typeof window === "undefined") {
        setUrlVariant(null);
        return;
      }
      try {
        const raw = new URLSearchParams(window.location.search).get("copy");
        const norm = raw?.trim().toUpperCase();
        setUrlVariant(norm === "A" || norm === "B" ? norm : null);
      } catch {
        setUrlVariant(null);
      }
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const resolvedVariant: EditorialCopyVariant =
    urlVariant ?? resolveDefaultVariant(override);
  return getEditorialCopy(resolvedVariant, override);
}
