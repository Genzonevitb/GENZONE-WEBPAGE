import { render } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Hero } from "@/components/genzone/Hero";
import { DEFAULT_HERO_SCROLL3D_CONFIG } from "@/components/genzone/Scroll3D";
import { TextRing } from "@/components/genzone/TextRing";

let mockSiteConfig: Record<string, unknown> = {};

vi.mock("@/lib/config-context", () => ({
  useSiteConfig: () => mockSiteConfig,
  useText: (id: string, defaultText: string) => {
    const entry = mockSiteConfig[`text.${id}`];
    if (entry && typeof entry === "object" && "text" in (entry as object)) {
      return String((entry as { text: string }).text) || defaultText;
    }
    return defaultText;
  },
}));

beforeAll(() => {
  if (typeof globalThis.IntersectionObserver === "undefined") {
    globalThis.IntersectionObserver = class IntersectionObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    } as unknown as typeof IntersectionObserver;
  }
});

describe("Hero 3D Scroll Rework & TextRing", () => {
  it("exports updated centred fly-through Scroll3D defaults (no early dim before 0.6)", () => {
    expect(DEFAULT_HERO_SCROLL3D_CONFIG.perspective).toBe(1200);
    expect(DEFAULT_HERO_SCROLL3D_CONFIG.depth).toBeGreaterThanOrEqual(800);
    expect(DEFAULT_HERO_SCROLL3D_CONFIG.layers.logo.fadeStart).toBeGreaterThanOrEqual(0.7);
    expect(DEFAULT_HERO_SCROLL3D_CONFIG.layers.logo.scaleEnd).toBeGreaterThanOrEqual(2);
    expect(DEFAULT_HERO_SCROLL3D_CONFIG.layers.words.fadeStart).toBeGreaterThanOrEqual(0.6);
    expect(DEFAULT_HERO_SCROLL3D_CONFIG.layers.nextSection.zStart).toBe(-800);
    expect(DEFAULT_HERO_SCROLL3D_CONFIG.layers.nextSection.fadeStart).toBeGreaterThanOrEqual(0.8);
  });

  it("renders a centred perspective stage, centred camera group, 3D TextRing, and unflattened SpiralMarquee", () => {
    const { container } = render(<Hero ready={true} />);
    const clip = container.querySelector('[data-scroll3d-clip="true"]') as HTMLElement;
    expect(clip).toBeTruthy();
    expect(clip.className).toContain("overflow-clip");

    const stage = container.querySelector('section[aria-label="Hero"]') as HTMLElement;
    expect(stage).toBeTruthy();
    expect(stage.style.perspective).toBe("1200px");
    expect(stage.style.perspectiveOrigin).toBe("50% 50%");

    const camera = container.querySelector('[data-scroll3d-camera="true"]') as HTMLElement;
    expect(camera).toBeTruthy();
    expect(camera.style.transformOrigin).toBe("50% 50%");

    const ring = container.querySelector('[data-text-ring="true"]') as HTMLElement;
    expect(ring).toBeTruthy();

    const flat = container.querySelector('[data-spiral-flat="true"]') as HTMLElement;
    expect(flat).toBeTruthy();

    const spiral = container.querySelector('[data-spiral-marquee="true"]') as HTMLElement;
    expect(spiral).toBeTruthy();
    expect(spiral.style.perspective).toBeFalsy();
    expect(spiral.style.transformStyle).toBe("preserve-3d");
    const chars = spiral.querySelectorAll('[data-spiral-char="true"]');
    expect(chars.length).toBeGreaterThan(20);
  });

  it("positions TextRing characters over 300deg cylinder in chars mode, flips back arc 180deg, and supports words mode", () => {
    const { container: charContainer } = render(
      <TextRing
        text="NOT ANOTHER CLUB. THIS IS GENZONE."
        radius={400}
        arc={300}
        mode="chars"
        speed={0}
      />,
    );
    const charItems = charContainer.querySelectorAll('[data-ring-item="true"]');
    expect(charItems.length).toBe("NOT ANOTHER CLUB. THIS IS GENZONE.".length);
    const firstStyle = (charItems[0] as HTMLElement).style.transform;
    expect(firstStyle).toContain("rotateY(-150.00deg)");
    expect(firstStyle).toContain("translateZ(400px)");
    expect(firstStyle).toContain("rotateY(180deg)");
    // Back-facing characters (-150deg) should be dimmed toward backOpacity (~0.25)
    expect(Number((charItems[0] as HTMLElement).style.opacity)).toBeCloseTo(0.25, 2);

    const { container: wordContainer } = render(
      <TextRing
        text="NOT ANOTHER CLUB. THIS IS GENZONE."
        radius={130}
        arc={300}
        mode="words"
        speed={0}
      />,
    );
    const wordItems = wordContainer.querySelectorAll('[data-ring-item="true"]');
    expect(Array.from(wordItems).map((el) => el.textContent)).toEqual([
      "NOT",
      "ANOTHER",
      "CLUB.",
      "THIS",
      "IS",
      "GENZONE.",
    ]);
  });

  it("keeps semantic headline words unbroken and honors text.* / hero_config settings", () => {
    mockSiteConfig = {
      "text.hero.line1": { text: "NOT ANOTHER" },
      "text.hero.line2": { text: "CLUB. THIS IS" },
      "text.hero.line3": { text: "GENZONE." },
    };

    const { container } = render(<Hero ready={true} />);
    const h1 = container.querySelector("h1") as HTMLElement;
    expect(h1).toBeTruthy();
    expect(h1.style.overflowWrap).toBe("normal");
    expect(h1.style.wordBreak).toBe("keep-all");
    expect(h1.style.hyphens).toBe("none");

    const wordSpans = Array.from(h1.querySelectorAll("span.whitespace-nowrap"));
    expect(wordSpans.map((s) => s.textContent)).toEqual([
      "NOT",
      "ANOTHER",
      "CLUB.",
      "THIS",
      "IS",
      "GENZONE.",
    ]);
  });

  it("crops logo image cleanly into a circle so square black corners are never visible", () => {
    mockSiteConfig = {
      site_identity: {
        logo_url: "https://example.com/logo.jpg",
      },
    };

    const { container } = render(<Hero ready={true} />);
    const img = container.querySelector('img[alt="GenZone logo"]');
    expect(img).toBeTruthy();
    const wrapper = img?.parentElement as HTMLElement;
    expect(wrapper.style.borderRadius).toBe("50%");
    expect(wrapper.style.overflow).toBe("hidden");
  });
});
