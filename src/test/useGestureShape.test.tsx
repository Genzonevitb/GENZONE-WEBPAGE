import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EasterEggModal } from "@/components/genzone/EasterEggModal";
import { Hero } from "@/components/genzone/Hero";
import {
  classifyDirection,
  DEFAULT_PATTERNS,
  recognizeGesturePoints,
  simplifyRuns,
  useGestureShape,
} from "@/hooks/useGestureShape";

let mockSiteConfig: Record<string, unknown> = {};

vi.mock("@/lib/config-context", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/config-context")>();
  return {
    ...actual,
    useSiteConfig: () => mockSiteConfig,
  };
});

beforeEach(() => {
  mockSiteConfig = {};
  window.sessionStorage.clear();
});

function GestureHarness({
  onMatch,
  onRender,
  enabled = true,
  maxDurationMs = 5000,
}: {
  onMatch: (pattern: string) => void;
  onRender?: (() => void) | undefined;
  enabled?: boolean | undefined;
  maxDurationMs?: number | undefined;
}) {
  onRender?.();
  const zoneRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<SVGPathElement>(null);

  useGestureShape({
    targetRef: zoneRef,
    onMatch,
    enabled,
    maxDurationMs,
    trailPathRef: trailRef,
  });

  return (
    <div ref={zoneRef} data-testid="zone">
      <svg>
        <path ref={trailRef} data-testid="trail" />
      </svg>
    </div>
  );
}

function dispatchPointer(
  el: HTMLElement,
  type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel",
  x: number,
  y: number,
  pointerId = 1,
  pointerType: "mouse" | "touch" = "mouse",
) {
  const event = new Event(type, { bubbles: true, cancelable: true }) as PointerEvent;
  Object.defineProperties(event, {
    clientX: { value: x },
    clientY: { value: y },
    pointerId: { value: pointerId },
    pointerType: { value: pointerType },
    button: { value: 0 },
  });
  el.dispatchEvent(event);
}

describe("useGestureShape pure helpers", () => {
  it("classifies dominant axes in screen coordinates", () => {
    expect(classifyDirection(-20, 5)).toBe("L");
    expect(classifyDirection(20, -4)).toBe("R");
    expect(classifyDirection(3, -18)).toBe("U");
    expect(classifyDirection(-3, 18)).toBe("D");
  });

  it("recognizes clean, curved/diagonal, compact, and hook-top capital G strokes", () => {
    // Classic LDRUL G
    expect(
      recognizeGesturePoints([
        { x: 160, y: 40 },
        { x: 110, y: 40 },
        { x: 60, y: 40 },
        { x: 60, y: 100 },
        { x: 60, y: 160 },
        { x: 110, y: 160 },
        { x: 160, y: 160 },
        { x: 160, y: 130 },
        { x: 160, y: 100 },
        { x: 130, y: 100 },
        { x: 105, y: 100 },
      ]),
    ).toBe("LDRUL");

    // Curved human G where upward turn + inward bar goes diagonally (produces LDRL)
    expect(
      recognizeGesturePoints([
        { x: 220, y: 45 },
        { x: 180, y: 38 },
        { x: 135, y: 55 },
        { x: 115, y: 105 },
        { x: 135, y: 165 },
        { x: 180, y: 175 },
        { x: 225, y: 155 },
        { x: 190, y: 125 },
      ]),
    ).toBe("LDRL");

    // Upper-right start arching up slightly before sweeping Left (ULDRUL)
    expect(
      recognizeGesturePoints([
        { x: 185, y: 58 },
        { x: 165, y: 30 },
        { x: 125, y: 28 },
        { x: 80, y: 38 },
        { x: 75, y: 105 },
        { x: 85, y: 162 },
        { x: 145, y: 166 },
        { x: 185, y: 150 },
        { x: 185, y: 112 },
        { x: 138, y: 112 },
      ]),
    ).toBe("ULDRUL");

    // Compact 32x36px phone glyph-sized G
    expect(
      recognizeGesturePoints(
        [
          { x: 48, y: 12 },
          { x: 32, y: 12 },
          { x: 20, y: 14 },
          { x: 20, y: 30 },
          { x: 20, y: 48 },
          { x: 35, y: 48 },
          { x: 50, y: 48 },
          { x: 50, y: 34 },
          { x: 36, y: 34 },
        ],
        6,
      ),
    ).toBe("LDRUL");

    // Compact 70px tall G tracing glyph
    expect(
      recognizeGesturePoints([
        { x: 95, y: 20 },
        { x: 65, y: 20 },
        { x: 40, y: 20 },
        { x: 40, y: 55 },
        { x: 40, y: 90 },
        { x: 70, y: 90 },
        { x: 98, y: 90 },
        { x: 98, y: 66 },
        { x: 72, y: 66 },
      ]),
    ).toBe("LDRUL");
  });

  it("coalesces hand wobbles and drops jitter runs for wobbly G", () => {
    const runs = [
      { dir: "L" as const, length: 16 },
      { dir: "U" as const, length: 10 }, // sandwiched wobble coalesced into L
      { dir: "L" as const, length: 18 },
      { dir: "D" as const, length: 90 },
      { dir: "L" as const, length: 10 }, // wobble dropped
      { dir: "D" as const, length: 35 },
      { dir: "R" as const, length: 95 },
      { dir: "U" as const, length: 55 },
      { dir: "R" as const, length: 11 }, // wobble dropped
      { dir: "L" as const, length: 40 },
    ];
    expect(simplifyRuns(runs)).toBe("LDRUL");
  });

  it("rejects circles at multiple start angles, C shapes, lines, and random scribbles", () => {
    for (const startOffset of [-Math.PI / 2, -Math.PI / 3, -Math.PI / 6]) {
      const fullCircle: Array<{ x: number; y: number }> = [];
      for (let i = 0; i <= 18; i += 1) {
        const angle = startOffset - (i / 18) * Math.PI * 2;
        fullCircle.push({
          x: 120 + Math.cos(angle) * 65,
          y: 120 + Math.sin(angle) * 65,
        });
      }
      const detected = recognizeGesturePoints(fullCircle);
      expect(DEFAULT_PATTERNS as readonly string[]).not.toContain(detected);
    }

    // Open C-shape (no inward crossbar)
    expect(
      recognizeGesturePoints([
        { x: 160, y: 40 },
        { x: 100, y: 35 },
        { x: 60, y: 80 },
        { x: 60, y: 130 },
        { x: 110, y: 165 },
        { x: 165, y: 155 },
      ]),
    ).toBe("LDR");

    // Straight line
    expect(
      recognizeGesturePoints([
        { x: 40, y: 50 },
        { x: 90, y: 50 },
        { x: 150, y: 50 },
      ]),
    ).toBe("R");

    // Zig-zag scribble
    expect(
      recognizeGesturePoints([
        { x: 20, y: 20 },
        { x: 70, y: 20 },
        { x: 20, y: 70 },
        { x: 80, y: 120 },
        { x: 140, y: 60 },
      ]),
    ).not.toBe("LDRUL");
  });
});

describe("useGestureShape hook", () => {
  it("recognizes mouse and touch pointer G strokes without re-rendering during pointermove", () => {
    const onMatch = vi.fn();
    const onRender = vi.fn();

    render(<GestureHarness onMatch={onMatch} onRender={onRender} />);
    const zone = screen.getByTestId("zone");
    const captureSpy = vi.fn();
    const releaseSpy = vi.fn();
    zone.setPointerCapture = captureSpy;
    zone.hasPointerCapture = () => true;
    zone.releasePointerCapture = releaseSpy;

    expect(onRender).toHaveBeenCalledTimes(1);

    // Mouse stroke
    act(() => {
      dispatchPointer(zone, "pointerdown", 150, 30, 1, "mouse");
      dispatchPointer(zone, "pointermove", 100, 30, 1, "mouse");
      dispatchPointer(zone, "pointermove", 50, 30, 1, "mouse");
      dispatchPointer(zone, "pointermove", 50, 90, 1, "mouse");
      dispatchPointer(zone, "pointermove", 50, 150, 1, "mouse");
      dispatchPointer(zone, "pointermove", 110, 150, 1, "mouse");
      dispatchPointer(zone, "pointermove", 150, 150, 1, "mouse");
      dispatchPointer(zone, "pointermove", 150, 120, 1, "mouse");
      dispatchPointer(zone, "pointermove", 150, 95, 1, "mouse");
      dispatchPointer(zone, "pointermove", 100, 95, 1, "mouse");
      dispatchPointer(zone, "pointerup", 100, 95, 1, "mouse");
    });

    // Touch curved G stroke
    act(() => {
      dispatchPointer(zone, "pointerdown", 190, 40, 2, "touch");
      dispatchPointer(zone, "pointermove", 120, 45, 2, "touch");
      dispatchPointer(zone, "pointermove", 95, 95, 2, "touch");
      dispatchPointer(zone, "pointermove", 110, 155, 2, "touch");
      dispatchPointer(zone, "pointermove", 160, 165, 2, "touch");
      dispatchPointer(zone, "pointermove", 195, 145, 2, "touch");
      dispatchPointer(zone, "pointermove", 160, 118, 2, "touch");
      dispatchPointer(zone, "pointerup", 155, 118, 2, "touch");
    });

    // Zero extra React renders during pointerdown/move/up
    expect(onRender).toHaveBeenCalledTimes(1);
    expect(captureSpy).toHaveBeenCalledWith(1);
    expect(captureSpy).toHaveBeenCalledWith(2);
    expect(releaseSpy).toHaveBeenCalledTimes(2);
    expect(onMatch).toHaveBeenCalledTimes(2);
  });

  it("recognizes a two-stroke C + crossbar capital G", () => {
    const onMatch = vi.fn();
    render(<GestureHarness onMatch={onMatch} />);
    const zone = screen.getByTestId("zone");

    // Stroke 1: open C
    act(() => {
      dispatchPointer(zone, "pointerdown", 180, 40, 1);
      dispatchPointer(zone, "pointermove", 120, 40, 1);
      dispatchPointer(zone, "pointermove", 70, 60, 1);
      dispatchPointer(zone, "pointermove", 70, 140, 1);
      dispatchPointer(zone, "pointermove", 120, 160, 1);
      dispatchPointer(zone, "pointermove", 180, 150, 1);
      dispatchPointer(zone, "pointerup", 180, 150, 1);
    });
    expect(onMatch).not.toHaveBeenCalled();

    // Stroke 2: inward horizontal crossbar
    act(() => {
      dispatchPointer(zone, "pointerdown", 185, 105, 1);
      dispatchPointer(zone, "pointermove", 155, 105, 1);
      dispatchPointer(zone, "pointermove", 125, 105, 1);
      dispatchPointer(zone, "pointerup", 125, 105, 1);
    });
    expect(onMatch).toHaveBeenCalledTimes(1);
  });

  it("tracks touch strokes via window fallback when pointer leaves zone without setPointerCapture", () => {
    const onMatch = vi.fn();
    render(<GestureHarness onMatch={onMatch} />);
    const zone = screen.getByTestId("zone");
    zone.setPointerCapture = () => {
      throw new Error("Unsupported in WebView");
    };

    act(() => {
      dispatchPointer(zone, "pointerdown", 60, 14, 7, "touch");
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 25, 16, 7, "touch");
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 25, 58, 7, "touch");
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 65, 58, 7, "touch");
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 65, 38, 7, "touch");
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 42, 38, 7, "touch");
      dispatchPointer(window as unknown as HTMLElement, "pointerup", 40, 38, 7, "touch");
    });

    expect(onMatch).toHaveBeenCalledTimes(1);
  });

  it("resets on pointercancel and ignores strokes when disabled", () => {
    const onMatch = vi.fn();
    const { rerender } = render(<GestureHarness onMatch={onMatch} enabled />);
    const zone = screen.getByTestId("zone");

    act(() => {
      dispatchPointer(zone, "pointerdown", 150, 30);
      dispatchPointer(zone, "pointermove", 50, 30);
      dispatchPointer(zone, "pointermove", 50, 150);
      dispatchPointer(zone, "pointercancel", 50, 150);
      dispatchPointer(zone, "pointermove", 150, 150);
      dispatchPointer(zone, "pointermove", 150, 95);
      dispatchPointer(zone, "pointermove", 100, 95);
      dispatchPointer(zone, "pointerup", 100, 95);
    });
    expect(onMatch).not.toHaveBeenCalled();

    rerender(<GestureHarness onMatch={onMatch} enabled={false} />);
    act(() => {
      dispatchPointer(zone, "pointerdown", 150, 30);
      dispatchPointer(zone, "pointermove", 50, 30);
      dispatchPointer(zone, "pointermove", 50, 150);
      dispatchPointer(zone, "pointermove", 150, 150);
      dispatchPointer(zone, "pointermove", 150, 95);
      dispatchPointer(zone, "pointermove", 100, 95);
      dispatchPointer(zone, "pointerup", 100, 95);
    });
    expect(onMatch).not.toHaveBeenCalled();
  });
});

describe("EasterEggModal and 1st/2nd/3rd progression", () => {
  it("renders accessible dialog without secret badge, moves focus, and closes on Esc or click", () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const onClose = vi.fn();
    render(<EasterEggModal open message="Custom zone message" onClose={onClose} />);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.queryByText(/GenZone Secret/i)).not.toBeInTheDocument();
    expect(screen.getByText("Custom zone message")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(2);
    getContextSpy.mockRestore();
  });

  it("shows different 1st, 2nd, and 3rd messages across consecutive triggers", () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const realNow = performance.now.bind(performance);
    let timeOffset = 5000;
    const perfSpy = vi.spyOn(performance, "now").mockImplementation(() => realNow() + timeOffset);

    render(<Hero ready />);

    // 1st time via keyboard g x3
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    expect(screen.getByText("You found it. Welcome to the zone.")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });

    // 2nd time past debounce
    timeOffset += 2500;
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    expect(
      screen.getByText("Back again? Level 2 unlocked — you know the secret."),
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });

    // 3rd time past debounce
    timeOffset += 2500;
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    expect(
      screen.getByText("Third time's legendary. Official GenZone insider unlocked."),
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });

    // 4th time in default "many" mode cycles back to 1st message
    timeOffset += 2500;
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    expect(screen.getByText("You found it. Welcome to the zone.")).toBeInTheDocument();

    getContextSpy.mockRestore();
    perfSpy.mockRestore();
  });

  it("stops after each once-per-visit message and persists across remount within visit", async () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const realNow = performance.now.bind(performance);
    let timeOffset = 5000;
    const perfSpy = vi.spyOn(performance, "now").mockImplementation(() => realNow() + timeOffset);
    mockSiteConfig = {
      easter_egg_mode_1: "once",
      easter_egg_mode_2: "once",
      easter_egg_mode_3: "once",
    };

    const { unmount } = render(<Hero ready />);

    // 1st
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    expect(screen.getByText("You found it. Welcome to the zone.")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });

    // 2nd
    timeOffset += 2500;
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    expect(
      screen.getByText("Back again? Level 2 unlocked — you know the secret."),
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });

    // 3rd
    timeOffset += 2500;
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    expect(
      screen.getByText("Third time's legendary. Official GenZone insider unlocked."),
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // 4th should NOT open since all 3 are once-per-visit
    timeOffset += 2500;
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Reload / remount during same site visit stays exhausted
    unmount();
    render(<Hero ready />);
    timeOffset += 2500;
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "g" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    getContextSpy.mockRestore();
    perfSpy.mockRestore();
  });

  it("supports mixed frequency modes (1st/2nd once, 3rd repeating many times)", () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const realNow = performance.now.bind(performance);
    let timeOffset = 5000;
    const perfSpy = vi.spyOn(performance, "now").mockImplementation(() => realNow() + timeOffset);
    mockSiteConfig = {
      easter_egg_mode_1: "once",
      easter_egg_mode_2: "once",
      easter_egg_mode_3: "many",
    };

    render(<Hero ready />);

    for (const expected of [
      "You found it. Welcome to the zone.",
      "Back again? Level 2 unlocked — you know the secret.",
      "Third time's legendary. Official GenZone insider unlocked.",
      "Third time's legendary. Official GenZone insider unlocked.",
    ]) {
      timeOffset += 2500;
      fireEvent.keyDown(window, { key: "g" });
      fireEvent.keyDown(window, { key: "g" });
      fireEvent.keyDown(window, { key: "g" });
      expect(screen.getByText(expected)).toBeInTheDocument();
      fireEvent.keyDown(window, { key: "Escape" });
    }

    getContextSpy.mockRestore();
    perfSpy.mockRestore();
  });

  it("omits confetti canvas when prefers-reduced-motion is enabled", () => {
    const origMatchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)",
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;

    const { container } = render(
      <EasterEggModal open message="Reduced motion test" onClose={() => {}} />,
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(container.ownerDocument.querySelector("canvas")).toBeNull();
    window.matchMedia = origMatchMedia;
  });

  it("only allows drawing capital G inside the G symbol of the Hero GenZone logo, ignoring heading text and other parts of the logo", () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    mockSiteConfig = { logo_url: "https://example.com/genzone-logo.png" };

    const { container } = render(<Hero ready />);

    // Heading gesture zone overlay must not exist on "GENZONE."
    expect(container.querySelector("[data-easter-egg-zone]")).toBeNull();

    const headingEl = screen.getByText("GENZONE.");
    act(() => {
      dispatchPointer(headingEl, "pointerdown", 150, 30);
      dispatchPointer(headingEl, "pointermove", 50, 30);
      dispatchPointer(headingEl, "pointermove", 50, 150);
      dispatchPointer(headingEl, "pointermove", 150, 150);
      dispatchPointer(headingEl, "pointermove", 150, 95);
      dispatchPointer(headingEl, "pointermove", 100, 95);
      dispatchPointer(headingEl, "pointerup", 100, 95);
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const gSymbolZone = container.querySelector(
      "[data-easter-egg-logo-zone='true'][data-easter-egg-symbol='G']",
    ) as HTMLElement | null;
    expect(gSymbolZone).not.toBeNull();
    expect(gSymbolZone!.className).toContain("left-[11%]");
    expect(gSymbolZone!.className).toContain("w-[35%]");

    // Mock G-symbol bounding box (left=55, top=65, right=240, bottom=270; other letters E/N/ZONE sit outside)
    vi.spyOn(gSymbolZone!, "getBoundingClientRect").mockReturnValue({
      left: 55,
      top: 65,
      right: 240,
      bottom: 270,
      width: 185,
      height: 205,
      x: 55,
      y: 65,
      toJSON: () => ({}),
    });

    // Stroke starting outside the G symbol (e.g. over EN at x=340 or ZONE at y=350) must be ignored
    act(() => {
      dispatchPointer(gSymbolZone!, "pointerdown", 380, 120);
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 280, 120);
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 280, 260);
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 380, 260);
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 380, 195);
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 325, 195);
      dispatchPointer(window as unknown as HTMLElement, "pointerup", 325, 195);
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Stroke starting strictly inside the G symbol triggers celebration
    act(() => {
      dispatchPointer(gSymbolZone!, "pointerdown", 205, 95, 2);
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 90, 95, 2);
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 90, 235, 2);
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 205, 235, 2);
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 205, 170, 2);
      dispatchPointer(window as unknown as HTMLElement, "pointermove", 145, 170, 2);
      dispatchPointer(window as unknown as HTMLElement, "pointerup", 145, 170, 2);
    });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("You found it. Welcome to the zone.")).toBeInTheDocument();

    getContextSpy.mockRestore();
  });
});
