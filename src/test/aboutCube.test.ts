import { describe, expect, it } from "vitest";
import {
  accentForCubeSlot,
  CUBE_FACE_LIMIT,
  DEFAULT_ABOUT_CUBE_FACES,
  DEFAULT_ABOUT_MAIN_HEADING,
  selectActiveCubeFaces,
  type AboutCubeFace,
} from "@/content/aboutCube";

describe("aboutCube simplified data model and seed helpers", () => {
  it("provides 4 plain About seed faces with no stats/labels and default pink-cyan-yellow-pink accents", () => {
    expect(DEFAULT_ABOUT_MAIN_HEADING).toBe("A playground for people who make things.");
    expect(DEFAULT_ABOUT_CUBE_FACES).toHaveLength(4);
    expect(DEFAULT_ABOUT_CUBE_FACES[0]?.title).toBe("Who we are");
    expect(DEFAULT_ABOUT_CUBE_FACES[3]?.title).toBe("Join the zone");

    for (const face of DEFAULT_ABOUT_CUBE_FACES) {
      expect(face.body).not.toMatch(/Members|Events|Domains/i);
      expect("label" in face).toBe(false);
      expect("stat_value" in face).toBe(false);
    }

    expect([0, 1, 2, 3].map((i) => accentForCubeSlot(i))).toEqual([
      "pink",
      "cyan",
      "yellow",
      "pink",
    ]);
  });

  it("falls back to built-in seed faces when DB returns null, empty, or all hidden rows", () => {
    expect(selectActiveCubeFaces(null)).toHaveLength(4);
    expect(selectActiveCubeFaces([])).toHaveLength(4);

    const hiddenRows: AboutCubeFace[] = DEFAULT_ABOUT_CUBE_FACES.map((f) => ({
      ...f,
      is_visible: false,
    }));
    const fallback = selectActiveCubeFaces(hiddenRows);
    expect(fallback).toHaveLength(4);
    expect(fallback[0]?.id).toBe("seed-face-1");
  });

  it("filters hidden rows, sorts by sort_order, and caps at 4 visible faces", () => {
    const custom: AboutCubeFace[] = [
      { id: "5", sort_order: 40, title: "Fifth", body: "Extra", is_visible: true },
      { id: "2", sort_order: 10, title: "Second", body: "Body 2", is_visible: true },
      { id: "hidden", sort_order: 5, title: "Hidden", body: "Skip", is_visible: false },
      { id: "1", sort_order: 1, title: "First", body: "Body 1", is_visible: true },
      { id: "4", sort_order: 30, title: "Fourth", body: "Body 4", is_visible: true },
      { id: "3", sort_order: 20, title: "Third", body: "Body 3", is_visible: true },
    ];

    const selected = selectActiveCubeFaces(custom);
    expect(selected).toHaveLength(CUBE_FACE_LIMIT);
    expect(selected.map((f) => f.id)).toEqual(["1", "2", "3", "4"]);
  });
});
