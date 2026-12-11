import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AboutCubeSection } from "@/components/genzone/AboutCubeSection";

let mockSiteConfig: Record<string, unknown> = {};
let mockDbResponse: { data: unknown[] | null; error: { message: string } | null } = {
  data: null,
  error: { message: "table missing" },
};

vi.mock("@/lib/config-context", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/config-context")>();
  return {
    ...actual,
    useSiteConfig: () => mockSiteConfig,
  };
});

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            order: () => ({
              limit: () =>
                Promise.resolve(
                  table === "about_cube_faces" ? mockDbResponse : { data: [], error: null },
                ),
            }),
          }),
        }),
      }),
    }),
  },
}));

function setReducedMotionMock(enabled: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)" ? enabled : false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
}

function dispatchPointer(
  el: HTMLElement,
  type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel",
  x: number,
  y: number,
  pointerId = 1,
) {
  const event = new Event(type, { bubbles: true, cancelable: true }) as PointerEvent;
  Object.defineProperties(event, {
    clientX: { value: x },
    clientY: { value: y },
    pointerId: { value: pointerId },
    pointerType: { value: "mouse" },
    button: { value: 0 },
  });
  el.dispatchEvent(event);
}

beforeEach(() => {
  mockSiteConfig = {};
  mockDbResponse = { data: null, error: { message: "offline fallback" } };
  document.body.style.overflow = "";
  setReducedMotionMock(false);

  if (typeof globalThis.IntersectionObserver === "undefined") {
    globalThis.IntersectionObserver = class IntersectionObserver {
      readonly root = null;
      readonly rootMargin = "";
      readonly thresholds = [0];
      private readonly cb: IntersectionObserverCallback;
      constructor(cb: IntersectionObserverCallback) {
        this.cb = cb;
      }
      observe(target: Element) {
        this.cb([{ isIntersecting: true, target } as IntersectionObserverEntry], this);
      }
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    };
  }
});

describe("AboutCubeSection & AboutCubeModal (sideways Y rotation)", () => {
  it("renders main heading from settings.about_heading, falls back to 4 plain faces, and uses rotateY only", async () => {
    mockSiteConfig = { about_heading: "Built different." };
    const { container } = render(<AboutCubeSection />);

    const section = container.querySelector("section#about");
    expect(section).not.toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.getByRole("heading", { name: "Built different." })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Who we are")).toBeInTheDocument();
    });
    expect(screen.getByText("What we do")).toBeInTheDocument();
    expect(screen.getByText("Our story")).toBeInTheDocument();
    expect(screen.getByText("Join the zone")).toBeInTheDocument();
    expect(screen.queryByText(/Members|Events|Domains|BY THE NUMBERS/i)).not.toBeInTheDocument();

    const prism = container.querySelector(".about-cube-prism") as HTMLElement | null;
    expect(prism).not.toBeNull();
    expect(prism!.style.transform).toContain("rotateY(");
    expect(prism!.style.transform).not.toContain("rotateX");
    expect(prism!.style.transform).not.toContain("rotateZ");

    // Non-front face inner text stays hidden while dimmed glass stays visible for depth
    const backFace = container.querySelector("[data-cube-slot='2']") as HTMLElement;
    const backInner = backFace.querySelector(".about-cube-face-inner") as HTMLElement;
    expect(Number(backFace.style.opacity)).toBeGreaterThanOrEqual(0.08);
    expect(Number(backFace.style.opacity)).toBeLessThanOrEqual(0.16);
    expect(backInner.style.visibility).toBe("hidden");

    // Bottom cube navigation (< • • • • >) is removed on all viewports
    expect(screen.queryByRole("group", { name: /Cube face indicators/i })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Rotate to (previous|next) cube face/i }),
    ).toBeNull();
  });

  it("renders custom Supabase faces and falls back to default main heading when settings.about_heading is empty", async () => {
    mockSiteConfig = { about_heading: "" };
    mockDbResponse = {
      error: null,
      data: [
        {
          id: "db-1",
          sort_order: 0,
          title: "Live Custom Heading",
          body: "Updated face body from Supabase.",
          is_visible: true,
        },
        {
          id: "db-2",
          sort_order: 1,
          title: "Second Face",
          body: "Designers and builders.",
          is_visible: true,
        },
        {
          id: "db-3",
          sort_order: 2,
          title: "Third Face",
          body: "Story text.",
          is_visible: true,
        },
        {
          id: "db-4",
          sort_order: 3,
          title: "Fourth Face",
          body: "Join the zone.",
          is_visible: true,
        },
      ],
    };

    render(<AboutCubeSection />);
    expect(
      screen.getByRole("heading", { name: "A playground for people who make things." }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("Live Custom Heading")).toBeInTheDocument();
    });
  });

  it("turns sideways on horizontal drag (>6px) without opening modal, while a tap (<=6px) opens enlarged dialog", async () => {
    const { container } = render(<AboutCubeSection />);
    const stage = container.querySelector("[data-about-cube-stage='true']") as HTMLElement;
    const prism = container.querySelector(".about-cube-prism") as HTMLElement;

    // Horizontal drag by 120px (> 6px threshold) -> turns rotateY, must NOT open modal
    act(() => {
      dispatchPointer(stage, "pointerdown", 220, 120, 1);
      dispatchPointer(stage, "pointermove", 100, 120, 1);
      dispatchPointer(stage, "pointerup", 100, 120, 1);
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(prism.style.transform).toContain("rotateY(");
    expect(prism.style.transform).not.toContain("rotateY(0.000deg)");

    // Tap (<= 6px move) -> opens enlarged dialog showing face heading and full info
    const firstFace = container.querySelector("[data-cube-slot='0']") as HTMLElement;
    act(() => {
      dispatchPointer(firstFace, "pointerdown", 100, 100, 2);
      dispatchPointer(firstFace, "pointerup", 102, 101, 2);
    });

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    await waitFor(() => {
      expect(document.body.style.overflow).toBe("hidden");
    });
    expect(within(dialog).getByText("1 / 4")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: /^Next$/i }));
    expect(within(dialog).getByText("2 / 4")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(within(dialog).getByText("3 / 4")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(document.body.style.overflow).toBe("");

    // Backdrop click also closes dialog
    act(() => {
      dispatchPointer(firstFace, "pointerdown", 100, 100, 3);
      dispatchPointer(firstFace, "pointerup", 100, 100, 3);
    });
    const reopenedDialog = await screen.findByRole("dialog");
    fireEvent.click(reopenedDialog.parentElement!);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(document.body.style.overflow).toBe("");
  });

  it("supports keyboard navigation on the focusable cube stage (ArrowRight/ArrowLeft + Enter)", async () => {
    const { container } = render(<AboutCubeSection />);
    const stage = container.querySelector("[data-about-cube-stage='true']") as HTMLElement;

    fireEvent.keyDown(stage, { key: "ArrowRight" });
    fireEvent.keyDown(stage, { key: "Enter" });

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("2 / 4")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: /Close face view/i }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("renders a static 2x2 glass card grid when prefers-reduced-motion is enabled", async () => {
    setReducedMotionMock(true);
    const { container } = render(<AboutCubeSection />);

    expect(container.querySelector(".about-cube-prism")).toBeNull();
    const grid = container.querySelector("[data-about-cube-reduced-grid='true']");
    expect(grid).not.toBeNull();

    const cards = grid!.querySelectorAll("button");
    expect(cards).toHaveLength(4);

    fireEvent.click(cards[2]!);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("3 / 4")).toBeInTheDocument();
  });
});
