export type SiteConfigRecord = Record<string, unknown>;

let _runtimeEditorialCopyOverride: Record<string, unknown> | null = null;

export function setRuntimeEditorialCopyOverride(raw: unknown): void {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    _runtimeEditorialCopyOverride = raw as Record<string, unknown>;
  } else {
    _runtimeEditorialCopyOverride = null;
  }
}

export function getRuntimeEditorialCopyOverride(): Record<string, unknown> | null {
  return _runtimeEditorialCopyOverride;
}

export interface SiteFlagsConfig {
  editorialTypeEnabled: boolean;
  tunnelFixEnabled: boolean;
  editorialGalleryEnabled: boolean;
  editorialPanelEnabled: boolean;
  eventsNewspaperEnabled: boolean;
  scene2Enabled: boolean;
  galleryParallaxEnabled: boolean;
  tunnelMobileV3: boolean;
  nativeTouchScroll: boolean;
  scene1HeadlineEnabled: boolean;
  scene1FarScreenEnabled: boolean;
}

export const DEFAULT_SITE_FLAGS: SiteFlagsConfig = {
  editorialTypeEnabled: true,
  tunnelFixEnabled: true,
  editorialGalleryEnabled: true,
  editorialPanelEnabled: true,
  eventsNewspaperEnabled: true,
  scene2Enabled: true,
  galleryParallaxEnabled: true,
  tunnelMobileV3: true,
  nativeTouchScroll: true,
  scene1HeadlineEnabled: true,
  scene1FarScreenEnabled: true,
};

export type NavSectionId = "home" | "about" | "events" | "gallery" | "panel" | "feedback";

export interface NavConfigItem {
  id: NavSectionId;
  label: string;
  visible: boolean;
}

export const DEFAULT_NAV_ITEMS: readonly NavConfigItem[] = [
  { id: "home", label: "Home", visible: true },
  { id: "about", label: "About", visible: true },
  { id: "events", label: "Events", visible: true },
  { id: "gallery", label: "Gallery", visible: true },
  { id: "panel", label: "Our Panel", visible: true },
  { id: "feedback", label: "Feedback", visible: true },
];

export interface GalleryEditorialConfig {
  tunnelDurationMs: number;
  defaultAlbumTitle: string;
  backButtonLabel: string;
  replayButtonLabel: string;
  tiltButtonLabel: string;
  closeButtonLabel: string;
  emptyAlbumText: string;
}

export const DEFAULT_GALLERY_EDITORIAL_CONFIG: GalleryEditorialConfig = {
  tunnelDurationMs: 3500,
  defaultAlbumTitle: "Gallery",
  backButtonLabel: "← Tunnel",
  replayButtonLabel: "Replay Wall",
  tiltButtonLabel: "3D Angle",
  closeButtonLabel: "× Close",
  emptyAlbumText: "No photos in this album yet",
};

export interface TvChannelConfig {
  code: string;
  label: string;
  filter: string;
  tint: string;
}

export interface Scene2TvConfig {
  heading: string;
  autoplay: boolean;
  fluidImageUrl: string;
  studioBackdropUrl: string;
  offHint: string;
  pausedHint: string;
  activeHint: string;
  reenterButtonLabel: string;
  channels: readonly TvChannelConfig[];
}

export const DEFAULT_TV_CHANNELS: readonly TvChannelConfig[] = [
  {
    code: "CH 01",
    label: "RGB FLOW",
    filter: "saturate(1.08) contrast(1.04)",
    tint: "radial-gradient(circle at 50% 50%, rgba(255,34,154,0.12), rgba(0,217,255,0.12) 55%, transparent 82%)",
  },
  {
    code: "CH 02",
    label: "NEON PULSE",
    filter: "hue-rotate(32deg) saturate(1.22) contrast(1.08)",
    tint: "radial-gradient(circle at 38% 58%, rgba(255,208,0,0.18), rgba(255,42,148,0.18) 55%, transparent 85%)",
  },
  {
    code: "CH 03",
    label: "CYBER STATIC",
    filter: "hue-rotate(-40deg) saturate(1.16) contrast(1.12)",
    tint: "radial-gradient(circle at 60% 42%, rgba(0,224,255,0.22), rgba(168,85,247,0.18) 55%, transparent 85%)",
  },
  {
    code: "CH 04",
    label: "COLOR BARS",
    filter: "saturate(0.92) contrast(1.18)",
    tint: "repeating-linear-gradient(90deg, rgba(255,42,148,0.16) 0 16.66%, rgba(255,212,0,0.12) 16.66% 33.33%, rgba(0,224,255,0.16) 33.33% 50%, rgba(168,85,247,0.14) 50% 66.66%, rgba(255,255,255,0.06) 66.66% 83.33%, rgba(0,0,0,0.18) 83.33% 100%)",
  },
];

export const DEFAULT_SCENE2_TV_CONFIG: Scene2TvConfig = {
  heading: "GenZone Broadcast",
  autoplay: true,
  fluidImageUrl: "/scene2/tv-fluid-bg.jpg",
  studioBackdropUrl: "/scene2/tv-studio-bg.jpg",
  offHint: "TV off · Press power dial to turn on",
  pausedHint: "Paused · Press dial to resume or switch channel",
  activeHint: "Power dial · Pause visual · Switch channel",
  reenterButtonLabel: "Re-enter Tunnel",
  channels: DEFAULT_TV_CHANNELS,
};

export interface PanelEditorialConfig {
  facultyKicker: string;
  facultyCountSuffix: string;
  facultyLocationTag: string;
  facultyCtaLabel: string;
  coreKicker: string;
  coreHeading: string;
  coreCountSuffix: string;
  teamsKicker: string;
  teamsHeading: string;
  teamsCountSuffix: string;
  leadBadgeLabel: string;
  coLeadBadgeLabel: string;
  wingBadgeLabel: string;
}

export const DEFAULT_PANEL_EDITORIAL_CONFIG: PanelEditorialConfig = {
  facultyKicker: "FACULTY COORDINATORS",
  facultyCountSuffix: "ADVISORS",
  facultyLocationTag: "VIT BHOPAL",
  facultyCtaLabel: "ID CARD",
  coreKicker: "EXECUTIVE BOARD",
  coreHeading: "THE CORE PANEL.",
  coreCountSuffix: "EXECUTIVES",
  teamsKicker: "TEAM LEADS",
  teamsHeading: "THE DOMAIN HEADS.",
  teamsCountSuffix: "TEAMS",
  leadBadgeLabel: "LEAD",
  coLeadBadgeLabel: "CO-LEAD",
  wingBadgeLabel: "3D ID WING",
};

export interface FeedbackFormConfig {
  kinds: readonly string[];
  namePlaceholder: string;
  emailPlaceholder: string;
  messagePlaceholder: string;
  submitLabel: string;
  sendingLabel: string;
  successTemplate: string;
  easterEggFooterHint: string;
}

export const DEFAULT_FEEDBACK_FORM_CONFIG: FeedbackFormConfig = {
  kinds: ["Idea", "Feedback", "Collab", "Other"],
  namePlaceholder: "Your name *",
  emailPlaceholder: "Email (optional)",
  messagePlaceholder: "Your message *",
  submitLabel: "Send it",
  sendingLabel: "Sending…",
  successTemplate: "Thanks {name}! Your {kind} landed in the zone.",
  easterEggFooterHint: "Click anywhere or press Esc to close",
};

export interface FooterMapConfig {
  mapHeading: string;
  mapEmbedUrl: string;
  mapSearchUrl: string;
}

export const DEFAULT_FOOTER_MAP_CONFIG: FooterMapConfig = {
  mapHeading: "Location Map",
  mapEmbedUrl:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3665.347!2d76.8519!3d23.0757!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x397ce93d0a8b9f7f%3A0x0!2sVIT%20Bhopal%20University!5e0!3m2!1sen!2sin!4v1600000000000!5m2!1sen!2sin",
  mapSearchUrl:
    "https://www.google.com/maps/search/?api=1&query=VIT+Bhopal+University+Kothri+Kalan+Sehore+Madhya+Pradesh",
};

export interface Scene1RuntimeConfig {
  corridorPosterUrl: string;
  fallbackLogoUrl: string;
  ribbonOpacityDesktop: number;
  ribbonOpacityMobile: number;
  grainOpacity: number;
  fogDensity: number;
  farScreenBrightness: number;
  easterEggDismissMs: number;
}

export const DEFAULT_SCENE1_RUNTIME_CONFIG: Scene1RuntimeConfig = {
  corridorPosterUrl: "/scene1/corridor-poster.webp",
  fallbackLogoUrl: "/genzone-fallback.svg",
  ribbonOpacityDesktop: 0.32,
  ribbonOpacityMobile: 0.22,
  grainOpacity: 0.04,
  fogDensity: 0.00024,
  farScreenBrightness: 0.38,
  easterEggDismissMs: 6000,
};

function asObj(val: unknown): SiteConfigRecord {
  return val && typeof val === "object" && !Array.isArray(val)
    ? (val as SiteConfigRecord)
    : {};
}

function asStr(val: unknown, fallback: string): string {
  return typeof val === "string" && val.trim().length > 0 ? val : fallback;
}

function strField(obj: SiteConfigRecord, key: string, fallback: string): string {
  return asStr(obj[key], fallback);
}

function asBool(val: unknown, fallback: boolean): boolean {
  if (typeof val === "boolean") return val;
  if (val === "true") return true;
  if (val === "false") return false;
  return fallback;
}

function boolField(obj: SiteConfigRecord, key: string, fallback: boolean): boolean {
  return asBool(obj[key], fallback);
}

function numField(obj: SiteConfigRecord, key: string, fallback: number, min: number, max: number): number {
  const val = obj[key];
  const n = typeof val === "number" ? val : typeof val === "string" ? Number(val) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeSafeMediaUrl(url: unknown, fallback: string): string {
  if (typeof url !== "string") return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("data:image/")
  ) {
    return trimmed;
  }
  return fallback;
}

function mediaField(obj: SiteConfigRecord, key: string, fallback: string): string {
  return sanitizeSafeMediaUrl(obj[key], fallback);
}

export function resolveSiteFlags(config: SiteConfigRecord | null | undefined): SiteFlagsConfig {
  const raw = asObj(config?.["site.flags"]);
  return {
    editorialTypeEnabled: boolField(raw, "editorialTypeEnabled", DEFAULT_SITE_FLAGS.editorialTypeEnabled),
    tunnelFixEnabled: boolField(raw, "tunnelFixEnabled", DEFAULT_SITE_FLAGS.tunnelFixEnabled),
    editorialGalleryEnabled: boolField(raw, "editorialGalleryEnabled", DEFAULT_SITE_FLAGS.editorialGalleryEnabled),
    editorialPanelEnabled: boolField(raw, "editorialPanelEnabled", DEFAULT_SITE_FLAGS.editorialPanelEnabled),
    eventsNewspaperEnabled: boolField(raw, "eventsNewspaperEnabled", DEFAULT_SITE_FLAGS.eventsNewspaperEnabled),
    scene2Enabled: boolField(raw, "scene2Enabled", DEFAULT_SITE_FLAGS.scene2Enabled),
    galleryParallaxEnabled: boolField(raw, "galleryParallaxEnabled", DEFAULT_SITE_FLAGS.galleryParallaxEnabled),
    tunnelMobileV3: boolField(raw, "tunnelMobileV3", DEFAULT_SITE_FLAGS.tunnelMobileV3),
    nativeTouchScroll: boolField(raw, "nativeTouchScroll", DEFAULT_SITE_FLAGS.nativeTouchScroll),
    scene1HeadlineEnabled: boolField(raw, "scene1HeadlineEnabled", DEFAULT_SITE_FLAGS.scene1HeadlineEnabled),
    scene1FarScreenEnabled: boolField(raw, "scene1FarScreenEnabled", DEFAULT_SITE_FLAGS.scene1FarScreenEnabled),
  };
}

export function resolveNavConfig(config: SiteConfigRecord | null | undefined): NavConfigItem[] {
  const raw = asObj(config?.["nav.config"]);
  const rawItems = Array.isArray(raw["items"]) ? raw["items"] : null;
  if (!rawItems || rawItems.length === 0) {
    return DEFAULT_NAV_ITEMS.map((item) => ({ ...item }));
  }

  const byId = new Map<string, SiteConfigRecord>();
  for (const item of rawItems) {
    const obj = asObj(item);
    const id = obj["id"];
    if (typeof id === "string") {
      byId.set(id, obj);
    }
  }

  const ordered: NavConfigItem[] = [];
  const seen = new Set<string>();
  for (const item of rawItems) {
    const obj = asObj(item);
    const id = typeof obj["id"] === "string" ? (obj["id"] as NavSectionId) : null;
    const def = DEFAULT_NAV_ITEMS.find((d) => d.id === id);
    if (!id || !def || seen.has(id)) continue;
    seen.add(id);
    ordered.push({
      id,
      label: strField(obj, "label", def.label),
      visible: boolField(obj, "visible", def.visible),
    });
  }
  for (const def of DEFAULT_NAV_ITEMS) {
    if (!seen.has(def.id)) {
      const ov = byId.get(def.id);
      ordered.push({
        id: def.id,
        label: ov ? strField(ov, "label", def.label) : def.label,
        visible: ov ? boolField(ov, "visible", def.visible) : def.visible,
      });
    }
  }
  return ordered;
}

export function resolveGalleryEditorialConfig(
  config: SiteConfigRecord | null | undefined,
): GalleryEditorialConfig {
  const raw = asObj(config?.["gallery.editorial"]);
  return {
    tunnelDurationMs: numField(raw, "tunnelDurationMs", DEFAULT_GALLERY_EDITORIAL_CONFIG.tunnelDurationMs, 1000, 12000),
    defaultAlbumTitle: strField(raw, "defaultAlbumTitle", DEFAULT_GALLERY_EDITORIAL_CONFIG.defaultAlbumTitle),
    backButtonLabel: strField(raw, "backButtonLabel", DEFAULT_GALLERY_EDITORIAL_CONFIG.backButtonLabel),
    replayButtonLabel: strField(raw, "replayButtonLabel", DEFAULT_GALLERY_EDITORIAL_CONFIG.replayButtonLabel),
    tiltButtonLabel: strField(raw, "tiltButtonLabel", DEFAULT_GALLERY_EDITORIAL_CONFIG.tiltButtonLabel),
    closeButtonLabel: strField(raw, "closeButtonLabel", DEFAULT_GALLERY_EDITORIAL_CONFIG.closeButtonLabel),
    emptyAlbumText: strField(raw, "emptyAlbumText", DEFAULT_GALLERY_EDITORIAL_CONFIG.emptyAlbumText),
  };
}

export function resolveScene2TvConfig(config: SiteConfigRecord | null | undefined): Scene2TvConfig {
  const raw = asObj(config?.["scene2.tv"]);
  const legacyHeading = config?.["scene2_tv_heading"];
  const legacyAutoplay = config?.["scene2_tv_autoplay"];

  const rawChannels = Array.isArray(raw["channels"]) ? raw["channels"] : null;
  const channels: TvChannelConfig[] =
    rawChannels && rawChannels.length > 0
      ? rawChannels
          .map((ch, idx) => {
            const c = asObj(ch);
            const def = DEFAULT_TV_CHANNELS[idx % DEFAULT_TV_CHANNELS.length]!;
            return {
              code: strField(c, "code", def.code),
              label: strField(c, "label", def.label),
              filter: strField(c, "filter", def.filter),
              tint: strField(c, "tint", def.tint),
            };
          })
          .filter((c) => c.code.length > 0 || c.label.length > 0)
      : [...DEFAULT_TV_CHANNELS];

  return {
    heading: strField(raw, "heading", asStr(legacyHeading, DEFAULT_SCENE2_TV_CONFIG.heading)),
    autoplay:
      raw["autoplay"] !== undefined
        ? boolField(raw, "autoplay", DEFAULT_SCENE2_TV_CONFIG.autoplay)
        : asBool(legacyAutoplay, DEFAULT_SCENE2_TV_CONFIG.autoplay),
    fluidImageUrl: mediaField(raw, "fluidImageUrl", DEFAULT_SCENE2_TV_CONFIG.fluidImageUrl),
    studioBackdropUrl: mediaField(raw, "studioBackdropUrl", DEFAULT_SCENE2_TV_CONFIG.studioBackdropUrl),
    offHint: strField(raw, "offHint", DEFAULT_SCENE2_TV_CONFIG.offHint),
    pausedHint: strField(raw, "pausedHint", DEFAULT_SCENE2_TV_CONFIG.pausedHint),
    activeHint: strField(raw, "activeHint", DEFAULT_SCENE2_TV_CONFIG.activeHint),
    reenterButtonLabel: strField(raw, "reenterButtonLabel", DEFAULT_SCENE2_TV_CONFIG.reenterButtonLabel),
    channels: channels.length > 0 ? channels : [...DEFAULT_TV_CHANNELS],
  };
}

export function resolvePanelEditorialConfig(
  config: SiteConfigRecord | null | undefined,
): PanelEditorialConfig {
  const raw = asObj(config?.["panel.editorial"]);
  return {
    facultyKicker: strField(raw, "facultyKicker", DEFAULT_PANEL_EDITORIAL_CONFIG.facultyKicker),
    facultyCountSuffix: strField(raw, "facultyCountSuffix", DEFAULT_PANEL_EDITORIAL_CONFIG.facultyCountSuffix),
    facultyLocationTag: strField(raw, "facultyLocationTag", DEFAULT_PANEL_EDITORIAL_CONFIG.facultyLocationTag),
    facultyCtaLabel: strField(raw, "facultyCtaLabel", DEFAULT_PANEL_EDITORIAL_CONFIG.facultyCtaLabel),
    coreKicker: strField(raw, "coreKicker", DEFAULT_PANEL_EDITORIAL_CONFIG.coreKicker),
    coreHeading: strField(raw, "coreHeading", DEFAULT_PANEL_EDITORIAL_CONFIG.coreHeading),
    coreCountSuffix: strField(raw, "coreCountSuffix", DEFAULT_PANEL_EDITORIAL_CONFIG.coreCountSuffix),
    teamsKicker: strField(raw, "teamsKicker", DEFAULT_PANEL_EDITORIAL_CONFIG.teamsKicker),
    teamsHeading: strField(raw, "teamsHeading", DEFAULT_PANEL_EDITORIAL_CONFIG.teamsHeading),
    teamsCountSuffix: strField(raw, "teamsCountSuffix", DEFAULT_PANEL_EDITORIAL_CONFIG.teamsCountSuffix),
    leadBadgeLabel: strField(raw, "leadBadgeLabel", DEFAULT_PANEL_EDITORIAL_CONFIG.leadBadgeLabel),
    coLeadBadgeLabel: strField(raw, "coLeadBadgeLabel", DEFAULT_PANEL_EDITORIAL_CONFIG.coLeadBadgeLabel),
    wingBadgeLabel: strField(raw, "wingBadgeLabel", DEFAULT_PANEL_EDITORIAL_CONFIG.wingBadgeLabel),
  };
}

export function resolveFeedbackFormConfig(
  config: SiteConfigRecord | null | undefined,
): FeedbackFormConfig {
  const raw = asObj(config?.["feedback.form"]);
  const rawList = raw["kinds"];
  const rawKinds = Array.isArray(rawList)
    ? rawList.filter((k): k is string => typeof k === "string" && k.trim().length > 0)
    : [];
  return {
    kinds: rawKinds.length > 0 ? rawKinds : [...DEFAULT_FEEDBACK_FORM_CONFIG.kinds],
    namePlaceholder: strField(raw, "namePlaceholder", DEFAULT_FEEDBACK_FORM_CONFIG.namePlaceholder),
    emailPlaceholder: strField(raw, "emailPlaceholder", DEFAULT_FEEDBACK_FORM_CONFIG.emailPlaceholder),
    messagePlaceholder: strField(raw, "messagePlaceholder", DEFAULT_FEEDBACK_FORM_CONFIG.messagePlaceholder),
    submitLabel: strField(raw, "submitLabel", DEFAULT_FEEDBACK_FORM_CONFIG.submitLabel),
    sendingLabel: strField(raw, "sendingLabel", DEFAULT_FEEDBACK_FORM_CONFIG.sendingLabel),
    successTemplate: strField(raw, "successTemplate", DEFAULT_FEEDBACK_FORM_CONFIG.successTemplate),
    easterEggFooterHint: strField(
      raw,
      "easterEggFooterHint",
      DEFAULT_FEEDBACK_FORM_CONFIG.easterEggFooterHint,
    ),
  };
}

export function resolveFooterMapConfig(
  config: SiteConfigRecord | null | undefined,
): FooterMapConfig {
  const raw = asObj(config?.["footer_config"]);
  return {
    mapHeading: strField(raw, "map_heading", DEFAULT_FOOTER_MAP_CONFIG.mapHeading),
    mapEmbedUrl: mediaField(raw, "map_embed_url", DEFAULT_FOOTER_MAP_CONFIG.mapEmbedUrl),
    mapSearchUrl: mediaField(raw, "map_search_url", DEFAULT_FOOTER_MAP_CONFIG.mapSearchUrl),
  };
}

export function resolveScene1RuntimeConfig(
  config: SiteConfigRecord | null | undefined,
): Scene1RuntimeConfig {
  const raw = asObj(config?.["scene1.runtime"]);
  return {
    corridorPosterUrl: mediaField(raw, "corridorPosterUrl", DEFAULT_SCENE1_RUNTIME_CONFIG.corridorPosterUrl),
    fallbackLogoUrl: mediaField(raw, "fallbackLogoUrl", DEFAULT_SCENE1_RUNTIME_CONFIG.fallbackLogoUrl),
    ribbonOpacityDesktop: numField(
      raw,
      "ribbonOpacityDesktop",
      DEFAULT_SCENE1_RUNTIME_CONFIG.ribbonOpacityDesktop,
      0,
      1,
    ),
    ribbonOpacityMobile: numField(
      raw,
      "ribbonOpacityMobile",
      DEFAULT_SCENE1_RUNTIME_CONFIG.ribbonOpacityMobile,
      0,
      1,
    ),
    grainOpacity: numField(raw, "grainOpacity", DEFAULT_SCENE1_RUNTIME_CONFIG.grainOpacity, 0, 0.25),
    fogDensity: numField(raw, "fogDensity", DEFAULT_SCENE1_RUNTIME_CONFIG.fogDensity, 0, 0.05),
    farScreenBrightness: numField(
      raw,
      "farScreenBrightness",
      DEFAULT_SCENE1_RUNTIME_CONFIG.farScreenBrightness,
      0,
      1,
    ),
    easterEggDismissMs: numField(
      raw,
      "easterEggDismissMs",
      DEFAULT_SCENE1_RUNTIME_CONFIG.easterEggDismissMs,
      1500,
      30000,
    ),
  };
}
