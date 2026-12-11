import { CUBE_ACCENT_THEMES, type CubeAccent } from "@/content/aboutCube";

export type VoiceAccent = CubeAccent;

export interface AboutVoiceMessage {
  id: string;
  sort_order: number;
  heading: string;
  message: string;
  person_name: string;
  person_role?: string | null;
  photo_url?: string | null;
  accent: VoiceAccent;
  is_visible: boolean;
  created_at?: string;
}

export const DEFAULT_VOICES_LABEL = "Voices";
export const DEFAULT_VOICES_HEADING = "Words from the people behind it.";

export const VOICE_ACCENT_THEMES = CUBE_ACCENT_THEMES;

export const DEFAULT_ABOUT_VOICES: readonly AboutVoiceMessage[] = [
  {
    id: "seed-voice-1",
    sort_order: 0,
    heading: "From the Faculty",
    message:
      "GenZone turns curiosity into craft — giving students a space where bold experiments, late-night builds, and creative teamwork thrive beyond the classroom.",
    person_name: "Faculty Advisor",
    person_role: "Faculty Coordinator",
    photo_url: null,
    accent: "cyan",
    is_visible: true,
  },
  {
    id: "seed-voice-2",
    sort_order: 1,
    heading: "From the President",
    message:
      "We started with one simple promise: build things worth showing up for. Whether you code, design, film, or organize, there is a stage waiting for you here.",
    person_name: "Club President",
    person_role: "President, GenZone",
    photo_url: null,
    accent: "pink",
    is_visible: true,
  },
  {
    id: "seed-voice-3",
    sort_order: 2,
    heading: "From the Vice President",
    message:
      "Every workshop, hackathon, and showcase happens because students step up with wild ideas and back each other to ship them on campus.",
    person_name: "Vice President",
    person_role: "Vice President, GenZone",
    photo_url: null,
    accent: "yellow",
    is_visible: true,
  },
];

export function normalizeVoiceAccent(accent: string | null | undefined): VoiceAccent {
  if (accent === "pink" || accent === "cyan" || accent === "yellow") {
    return accent;
  }
  return "pink";
}

/**
 * Derives 1-2 uppercase initials for avatar fallbacks when photo_url is missing or fails to load.
 */
export function getPersonInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GZ";
  if (parts.length === 1) {
    return (parts[0] ?? "GZ").slice(0, 2).toUpperCase();
  }
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

/**
 * Filters visible messages and orders them strictly by sort_order ascending, then created_at.
 */
export function sortVisibleVoices(
  rows: readonly AboutVoiceMessage[] | null | undefined,
): AboutVoiceMessage[] {
  if (!rows || rows.length === 0) return [];
  return [...rows]
    .filter((row) => row.is_visible)
    .sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return (a.created_at ?? "").localeCompare(b.created_at ?? "");
    });
}
