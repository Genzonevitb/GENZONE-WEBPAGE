export type CubeAccent = "pink" | "cyan" | "yellow";

export interface AboutCubeAccentTheme {
  textClass: string;
  pillClass: string;
  borderColor: string;
  glassBg: string;
  glowShadow: string;
  floorGlow: string;
  dotColor: string;
}

export const DEFAULT_ABOUT_MAIN_HEADING = "A playground for people who make things.";

export const CUBE_DEFAULT_ACCENTS: readonly [CubeAccent, CubeAccent, CubeAccent, CubeAccent] = [
  "pink",
  "cyan",
  "yellow",
  "pink",
];

export const CUBE_ACCENT_THEMES: Record<CubeAccent, AboutCubeAccentTheme> = {
  pink: {
    textClass: "text-pink",
    pillClass: "border-pink/45 bg-pink/15 text-pink",
    borderColor: "rgba(255, 22, 138, 0.72)",
    glassBg:
      "linear-gradient(155deg, rgba(255, 22, 138, 0.14) 0%, rgba(255, 255, 255, 0.08) 42%, rgba(6, 6, 10, 0.78) 100%)",
    glowShadow:
      "0 0 32px rgba(255, 22, 138, 0.24), inset 0 0 24px rgba(255, 22, 138, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
    floorGlow:
      "radial-gradient(ellipse at center, rgba(255, 22, 138, 0.42) 0%, rgba(255, 22, 138, 0.14) 50%, transparent 76%)",
    dotColor: "var(--neon-pink)",
  },
  cyan: {
    textClass: "text-cyan",
    pillClass: "border-cyan/45 bg-cyan/15 text-cyan",
    borderColor: "rgba(0, 217, 255, 0.72)",
    glassBg:
      "linear-gradient(155deg, rgba(0, 217, 255, 0.14) 0%, rgba(255, 255, 255, 0.08) 42%, rgba(6, 6, 10, 0.78) 100%)",
    glowShadow:
      "0 0 32px rgba(0, 217, 255, 0.24), inset 0 0 24px rgba(0, 217, 255, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
    floorGlow:
      "radial-gradient(ellipse at center, rgba(0, 217, 255, 0.42) 0%, rgba(0, 217, 255, 0.14) 50%, transparent 76%)",
    dotColor: "var(--neon-cyan)",
  },
  yellow: {
    textClass: "text-yellow",
    pillClass: "border-yellow/45 bg-yellow/15 text-yellow",
    borderColor: "rgba(255, 213, 0, 0.72)",
    glassBg:
      "linear-gradient(155deg, rgba(255, 213, 0, 0.14) 0%, rgba(255, 255, 255, 0.08) 42%, rgba(6, 6, 10, 0.78) 100%)",
    glowShadow:
      "0 0 32px rgba(255, 213, 0, 0.2), inset 0 0 24px rgba(255, 213, 0, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.28)",
    floorGlow:
      "radial-gradient(ellipse at center, rgba(255, 213, 0, 0.38) 0%, rgba(255, 213, 0, 0.12) 50%, transparent 76%)",
    dotColor: "var(--neon-yellow)",
  },
};

export interface AboutCubeFace {
  id: string;
  sort_order: number;
  title: string;
  body: string;
  is_visible: boolean;
  created_at?: string;
}

export const CUBE_FACE_LIMIT = 4;

export const DEFAULT_ABOUT_CUBE_FACES: readonly AboutCubeFace[] = [
  {
    id: "seed-face-1",
    sort_order: 0,
    title: "Who we are",
    body: "GenZone is the college's creative and technical club — a crew of designers, coders, filmmakers, artists and curious minds who'd rather build than sit still.",
    is_visible: true,
  },
  {
    id: "seed-face-2",
    sort_order: 1,
    title: "What we do",
    body: "Hands-on workshops, 24-hour hackathons, showcases and campus experiences where ideas turn into real projects.",
    is_visible: true,
  },
  {
    id: "seed-face-3",
    sort_order: 2,
    title: "Our story",
    body: "[Placeholder: your club's story, mission and founding year go here.]",
    is_visible: true,
  },
  {
    id: "seed-face-4",
    sort_order: 3,
    title: "Join the zone",
    body: "Ready to make something loud? Come build, design, film, code and ship projects with GenZone this semester.",
    is_visible: true,
  },
];

export function accentForCubeSlot(slotIndex: number): CubeAccent {
  return CUBE_DEFAULT_ACCENTS[((slotIndex % 4) + 4) % 4] ?? "pink";
}

/**
 * Selects visible faces in sort order and caps at the 4 cube sides.
 * Falls back to built-in seed faces when none are available or visible.
 */
export function selectActiveCubeFaces(
  rows: readonly AboutCubeFace[] | null | undefined,
): AboutCubeFace[] {
  if (!rows || rows.length === 0) {
    return DEFAULT_ABOUT_CUBE_FACES.map((f) => ({ ...f }));
  }

  const visible = [...rows]
    .filter((face) => face.is_visible)
    .sort((a, b) => a.sort_order - b.sort_order);

  if (visible.length === 0) {
    return DEFAULT_ABOUT_CUBE_FACES.map((f) => ({ ...f }));
  }

  return visible.slice(0, CUBE_FACE_LIMIT);
}
