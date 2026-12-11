import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AboutVoicesStrip } from "@/components/genzone/AboutVoicesStrip";
import {
  getPersonInitials,
  sortVisibleVoices,
  type AboutVoiceMessage,
} from "@/content/aboutVoices";

let mockSiteConfig: Record<string, unknown> = {};
let mockVoicesResponse: { data: unknown[] | null; error: { message: string } | null } = {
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
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            order: () => ({
              limit: () => Promise.resolve(mockVoicesResponse),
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
  mockVoicesResponse = { data: null, error: { message: "offline" } };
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

describe("aboutVoices helpers & strip + read-more modal", () => {
  it("computes initials cleanly and orders visible voices strictly by sort_order", () => {
    expect(getPersonInitials("Dr. Ananya Sharma")).toBe("DS");
    expect(getPersonInitials("GenZone")).toBe("GE");

    const rows: AboutVoiceMessage[] = [
      {
        id: "b",
        sort_order: 2,
        heading: "Third",
        message: "msg 3",
        person_name: "C",
        accent: "yellow",
        is_visible: true,
      },
      {
        id: "h",
        sort_order: 0,
        heading: "Hidden",
        message: "hidden msg",
        person_name: "H",
        accent: "pink",
        is_visible: false,
      },
      {
        id: "a",
        sort_order: 1,
        heading: "First",
        message: "msg 1",
        person_name: "A",
        accent: "cyan",
        is_visible: true,
      },
    ];
    expect(sortVisibleVoices(rows).map((r) => r.heading)).toEqual(["First", "Third"]);
  });

  it("uses settings label/heading, renders rectangular moving cards even for 3 seed messages, and omits initials icon without photo", async () => {
    mockSiteConfig = {
      about_voices_label: "Leadership Voices",
      about_voices_heading: "Notes from the builders.",
    };
    const { container } = render(<AboutVoicesStrip />);

    expect(screen.getByText("Leadership Voices")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Notes from the builders." })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getAllByText("From the Faculty").length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getAllByText("From the President").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("From the Vice President").length).toBeGreaterThanOrEqual(1);

    // Moving sideways loop is active even for 3 messages, and no FA/CP/VP initials icon renders
    expect(container.querySelector("[data-voices-mode='loop']")).not.toBeNull();
    expect(screen.queryByText("FA")).toBeNull();
    expect(screen.queryByText("CP")).toBeNull();
    expect(screen.queryByText("VP")).toBeNull();

    const firstCard = screen.getByRole("button", { name: "From the Faculty — Faculty Advisor" });
    expect(firstCard.className).toContain("sm:w-[420px]");
    expect(firstCard.className).toContain("sm:h-[260px]");
  });

  it("hides quietly when Supabase succeeds with zero visible messages", async () => {
    mockVoicesResponse = { data: [], error: null };
    const { container } = render(<AboutVoicesStrip />);

    await waitFor(() => {
      expect(container.querySelector("[data-about-voices-section='true']")).toBeNull();
    });
  });

  it("switches to continuous sideways loop for >= 4 messages, ignores drag >6px, opens Read-more dialog on click, and supports Esc / Prev / Next", async () => {
    const fourMessages: AboutVoiceMessage[] = [
      {
        id: "v1",
        sort_order: 10,
        heading: "From the Tech Lead",
        message: "Full detailed technical note that expands inside the dialog cleanly.",
        person_name: "Rohan Verma",
        person_role: "Technical Lead",
        photo_url: null,
        accent: "cyan",
        is_visible: true,
      },
      {
        id: "v0",
        sort_order: 0,
        heading: "From the Faculty",
        message: "Faculty note first in sort_order.",
        person_name: "Prof. Mehta",
        person_role: "Faculty Advisor",
        photo_url: "https://example.com/mehta.webp",
        accent: "pink",
        is_visible: true,
      },
      {
        id: "v2",
        sort_order: 20,
        heading: "From Design",
        message: "Designers keep pixels bold.",
        person_name: "Sara Khan",
        person_role: "Design Head",
        photo_url: null,
        accent: "yellow",
        is_visible: true,
      },
      {
        id: "v3",
        sort_order: 30,
        heading: "From Media",
        message: "Every reel tells our story.",
        person_name: "Arjun Rao",
        person_role: "Media Lead",
        photo_url: null,
        accent: "pink",
        is_visible: true,
      },
    ];
    mockVoicesResponse = { data: fourMessages, error: null };

    const { container } = render(<AboutVoicesStrip />);

    const loopEl = await waitFor(() => {
      const el = container.querySelector("[data-voices-mode='loop']") as HTMLElement | null;
      expect(el).not.toBeNull();
      return el!;
    });

    // Horizontal drag (>6px) moves track via translate3d and suppresses click so dialog does not open
    act(() => {
      dispatchPointer(loopEl, "pointerdown", 300, 120, 1);
      dispatchPointer(loopEl, "pointermove", 200, 120, 1);
      dispatchPointer(loopEl, "pointerup", 200, 120, 1);
    });
    const firstBtn = screen.getByRole("button", { name: "From the Faculty — Prof. Mehta" });
    fireEvent.click(firstBtn);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Wait past suppressClick window, then tap/click normally
    await act(async () => {
      await new Promise((r) => setTimeout(r, 170));
    });
    fireEvent.click(firstBtn);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    await waitFor(() => {
      expect(document.body.style.overflow).toBe("hidden");
    });
    expect(within(dialog).getByText("1 / 4")).toBeInTheDocument();
    expect(within(dialog).getByText("From the Faculty")).toBeInTheDocument();
    // Prof. Mehta has photo_url so image renders cleanly; moving to Rohan Verma (no photo) renders no RV initials icon
    expect(within(dialog).getByRole("img", { name: "Prof. Mehta" })).toBeInTheDocument();

    // Prev / Next + ArrowRight follow admin sort_order (Prof. Mehta -> Rohan Verma)
    fireEvent.click(within(dialog).getByRole("button", { name: /^Next$/i }));
    expect(within(dialog).getByText("2 / 4")).toBeInTheDocument();
    expect(within(dialog).getByText("From the Tech Lead")).toBeInTheDocument();
    expect(within(dialog).queryByText("RV")).toBeNull();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(within(dialog).getByText("3 / 4")).toBeInTheDocument();
    expect(within(dialog).getByText("From Design")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(document.body.style.overflow).toBe("");
  });

  it("renders a scrollable snap row with prev/next buttons under prefers-reduced-motion", async () => {
    setReducedMotionMock(true);
    const { container } = render(<AboutVoicesStrip />);

    await waitFor(() => {
      expect(container.querySelector("[data-voices-mode='reduced-scroll']")).not.toBeNull();
    });
    expect(screen.getByRole("button", { name: "Scroll voices left" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Scroll voices right" })).toBeInTheDocument();
  });
});
