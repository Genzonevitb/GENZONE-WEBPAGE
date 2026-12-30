import { describe, expect, it } from "vitest";
import {
  DEFAULT_FEEDBACK_FORM_CONFIG,
  DEFAULT_FOOTER_MAP_CONFIG,
  DEFAULT_GALLERY_EDITORIAL_CONFIG,
  DEFAULT_NAV_ITEMS,
  DEFAULT_PANEL_EDITORIAL_CONFIG,
  DEFAULT_SCENE1_RUNTIME_CONFIG,
  DEFAULT_SCENE2_TV_CONFIG,
  DEFAULT_SITE_FLAGS,
  resolveFeedbackFormConfig,
  resolveFooterMapConfig,
  resolveGalleryEditorialConfig,
  resolveNavConfig,
  resolvePanelEditorialConfig,
  resolveScene1RuntimeConfig,
  resolveScene2TvConfig,
  resolveSiteFlags,
} from "@/lib/siteConfigResolvers";
import { getEditorialCopy } from "@/components/genzone/4d-tunnel/editorialCopy";

describe("siteConfigResolvers", () => {
  it("falls back safely to defaults when config is empty", () => {
    expect(resolveSiteFlags({})).toEqual(DEFAULT_SITE_FLAGS);
    expect(resolveNavConfig({})).toEqual(DEFAULT_NAV_ITEMS);
    expect(resolveGalleryEditorialConfig({})).toEqual(DEFAULT_GALLERY_EDITORIAL_CONFIG);
    expect(resolveScene2TvConfig({})).toEqual(DEFAULT_SCENE2_TV_CONFIG);
    expect(resolvePanelEditorialConfig({})).toEqual(DEFAULT_PANEL_EDITORIAL_CONFIG);
    expect(resolveFeedbackFormConfig({})).toEqual(DEFAULT_FEEDBACK_FORM_CONFIG);
    expect(resolveFooterMapConfig({})).toEqual(DEFAULT_FOOTER_MAP_CONFIG);
    expect(resolveScene1RuntimeConfig({})).toEqual(DEFAULT_SCENE1_RUNTIME_CONFIG);
  });

  it("applies custom Admin overrides safely while preserving order and sanitizing media URLs", () => {
    const cfg = {
      "site.flags": {
        eventsNewspaperEnabled: false,
        scene1HeadlineEnabled: false,
      },
      "nav.config": {
        items: [
          { id: "feedback", label: "Contact", visible: true },
          { id: "events", label: "Drops", visible: false },
        ],
      },
      "scene2.tv": {
        heading: "Campus TV",
        autoplay: false,
        fluidImageUrl: "javascript:alert(1)",
        studioBackdropUrl: "https://cdn.example.com/studio.webp",
        reenterButtonLabel: "Back In",
      },
      "feedback.form": {
        kinds: ["Bug", "Pitch"],
        submitLabel: "Send Note",
      },
    };

    const flags = resolveSiteFlags(cfg);
    expect(flags.eventsNewspaperEnabled).toBe(false);
    expect(flags.scene1HeadlineEnabled).toBe(false);
    expect(flags.editorialPanelEnabled).toBe(true);

    const nav = resolveNavConfig(cfg);
    expect(nav[0]).toEqual({ id: "feedback", label: "Contact", visible: true });
    expect(nav[1]).toEqual({ id: "events", label: "Drops", visible: false });
    expect(nav.length).toBe(DEFAULT_NAV_ITEMS.length);

    const tv = resolveScene2TvConfig(cfg);
    expect(tv.heading).toBe("Campus TV");
    expect(tv.autoplay).toBe(false);
    expect(tv.fluidImageUrl).toBe(DEFAULT_SCENE2_TV_CONFIG.fluidImageUrl);
    expect(tv.studioBackdropUrl).toBe("https://cdn.example.com/studio.webp");
    expect(tv.reenterButtonLabel).toBe("Back In");

    const fb = resolveFeedbackFormConfig(cfg);
    expect(fb.kinds).toEqual(["Bug", "Pitch"]);
    expect(fb.submitLabel).toBe("Send Note");
  });

  it("supports legacy settings keys for TV fallback", () => {
    const tv = resolveScene2TvConfig({
      scene2_tv_heading: "Legacy TV Title",
      scene2_tv_autoplay: "false",
    });
    expect(tv.heading).toBe("Legacy TV Title");
    expect(tv.autoplay).toBe(false);
  });

  it("merges editorial.copy Admin overrides cleanly without mutating defaults", () => {
    const bundle = getEditorialCopy("picked", {
      introSubtitle: { A: "Custom intro line", pick: "A" },
      gallery: { heading: { A: "Custom Stalk Headline", pick: "A" } },
    });
    expect(bundle.introSubtitle).toBe("Custom intro line");
    expect(bundle.gallery.heading).toBe("Custom Stalk Headline");
    expect(getEditorialCopy("A").gallery.heading).toBe("Ready to stalk us?");
  });
});
