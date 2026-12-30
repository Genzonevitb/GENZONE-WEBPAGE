import { useEffect, useState } from "react";
import { Calendar, Home, Images, MessageSquare, Sparkles, Users } from "lucide-react";
import { Dock, DockIcon, DockItem, DockLabel } from "@/components/ui/dock";
import { useSiteConfig } from "@/lib/config-context";
import { resolveNavConfig, type NavSectionId } from "@/lib/siteConfigResolvers";
import {
  NATIVE_TOUCH_SCROLL,
  getStableViewportHeight,
  isMobileTouchViewport,
  markProgrammaticScrollIntent,
  registerCancellableSmoothScroll,
} from "@/lib/mobileScrollStability";

const NAV_ICONS: Record<NavSectionId, typeof Home> = {
  home: Home,
  about: Sparkles,
  events: Calendar,
  gallery: Images,
  panel: Users,
  feedback: MessageSquare,
};

export function Nav() {
  const [active, setActive] = useState("home");
  const [logoError, setLogoError] = useState(false);
  const [isCompact, setIsCompact] = useState(false);
  const [isUltraNarrow, setIsUltraNarrow] = useState(false);

  const config = useSiteConfig();
  const visibleNavItems = resolveNavConfig(config).filter((item) => item.visible);
  const siteId = (config["site_identity"] as any) ?? {};
  const logoUrl = siteId.logo_url || (config["logo_url"] as string) || null;
  const clubName = siteId.club_name || (config["club_name"] as string) || "GenZone";
  const showLogo = !!logoUrl && !logoError;

  useEffect(() => {
    const updateSize = () => {
      const w = window.innerWidth;
      setIsCompact(w < 768);
      setIsUltraNarrow(w < 375);
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  useEffect(() => {
    const syncSpy = () => {
      const emergeEl = document.querySelector<HTMLElement>('[data-scroll3d-emerge="true"]');
      const homeActive = emergeEl ? emergeEl.dataset["emergeActive"] !== "true" : true;
      const mid = NATIVE_TOUCH_SCROLL ? getStableViewportHeight(0.48) : window.innerHeight * 0.48;
      let picked: string | null = null;
      for (const n of visibleNavItems) {
        if (n.id === "about" && emergeEl && homeActive) continue;
        const el = document.getElementById(n.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= mid && r.bottom >= mid) {
          picked = n.id;
        }
      }
      if (!picked && emergeEl && homeActive && window.scrollY < window.innerHeight * 2) {
        picked = "home";
      }
      if (picked) setActive(picked);
    };

    const obs = new IntersectionObserver(() => syncSpy(), { rootMargin: "-45% 0px -50% 0px" });
    visibleNavItems.forEach((n) => {
      const el = document.getElementById(n.id);
      if (el) obs.observe(el);
    });
    window.addEventListener("scroll", syncSpy, { passive: true });
    window.addEventListener("gz:emerge-change", syncSpy);
    syncSpy();
    return () => {
      obs.disconnect();
      window.removeEventListener("scroll", syncSpy);
      window.removeEventListener("gz:emerge-change", syncSpy);
    };
  }, [visibleNavItems.map((n) => `${n.id}:${n.visible}`).join(",")]);

  const scrollToSection = (e: React.MouseEvent<HTMLElement>, id: string) => {
    e.preventDefault();
    setActive(id);
    if (NATIVE_TOUCH_SCROLL) {
      markProgrammaticScrollIntent(`nav:${id}`);
      registerCancellableSmoothScroll(() => {
        window.scrollTo({ top: window.scrollY, behavior: "instant" as ScrollBehavior });
      });
    }
    if (id === "about") {
      const emergeEl = document.querySelector<HTMLElement>('[data-scroll3d-emerge="true"]');
      if (emergeEl) {
        const y = emergeEl.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: y, behavior: "smooth" });
        if (!NATIVE_TOUCH_SCROLL || !isMobileTouchViewport()) {
          window.history.replaceState(null, "", "#about");
        }
        return;
      }
    }
    const target = document.getElementById(id);
    if (target) {
      if (NATIVE_TOUCH_SCROLL) {
        const scrollMt = parseFloat(getComputedStyle(target).scrollMarginTop || "0") || 0;
        const y = Math.max(0, target.getBoundingClientRect().top + window.scrollY - scrollMt);
        window.scrollTo({ top: y, behavior: "smooth" });
      } else {
        target.scrollIntoView({ behavior: "smooth" });
      }
      if (!NATIVE_TOUCH_SCROLL || !isMobileTouchViewport()) {
        window.history.replaceState(null, "", `#${id}`);
      }
    }
  };

  return (
    <>
      <a
        href="#home"
        onClick={(e) => scrollToSection(e, "home")}
        style={
          isCompact
            ? {
                left: "max(12px, env(safe-area-inset-left, 0px))",
                top: "calc(env(safe-area-inset-top, 0px) + 12px)",
              }
            : undefined
        }
        className="fixed left-3 top-3 z-50 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/80 border border-white/20 shadow-lg md:bg-black/60 md:backdrop-blur-md md:h-12 md:w-12 md:left-8 md:top-5"
        aria-label={`${clubName} home`}
      >
        {showLogo ? (
          <img
            src={logoUrl!}
            alt={clubName}
            className="h-8 w-8 shrink-0 rounded-full object-cover transition-transform hover:scale-110 md:mix-blend-screen sm:h-9 sm:w-9 md:h-10 md:w-10"
            onError={() => setLogoError(true)}
          />
        ) : (
          <img
            src="/favicon.png"
            alt={clubName}
            className="h-8 w-8 shrink-0 rounded-full object-cover transition-transform hover:scale-110 sm:h-9 sm:w-9 md:h-10 md:w-10"
          />
        )}
      </a>

      {/* Top-center Apple-style Dock navigation (desktop + mobile) */}
      <nav
        aria-label="Primary navigation"
        style={
          isCompact
            ? {
                top: "calc(env(safe-area-inset-top, 0px) + 10px)",
                right: isUltraNarrow ? "max(12px, env(safe-area-inset-right, 0px))" : undefined,
                left: isUltraNarrow ? "auto" : "50%",
                maxWidth: "calc(100% - 68px)",
              }
            : undefined
        }
        className={`fixed top-2.5 z-50 box-border md:left-1/2 md:top-4 md:max-w-none md:-translate-x-1/2 ${
          isUltraNarrow ? "translate-x-0" : "left-1/2 -translate-x-1/2"
        }`}
      >
        <Dock
          position="top"
          panelHeight={isCompact ? (isUltraNarrow ? 42 : 46) : 58}
          baseSize={isCompact ? (isUltraNarrow ? 28 : 32) : 40}
          magnification={isCompact ? (isUltraNarrow ? 34 : 44) : 64}
          distance={isCompact ? 90 : 140}
          className="gap-1.5 rounded-2xl border border-white/15 bg-background/75 px-2.5 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl md:gap-2.5 md:px-3.5"
        >
          {visibleNavItems.map((n) => {
            const Icon = NAV_ICONS[n.id] ?? Home;
            const isActive = active === n.id;
            return (
              <DockItem
                key={n.id}
                href={`#${n.id}`}
                onClick={(e) => scrollToSection(e, n.id)}
                aria-label={n.label}
                aria-current={isActive ? "page" : undefined}
                className={`aspect-square rounded-full border transition-colors ${
                  isActive
                    ? "border-pink/60 bg-pink/20 text-pink shadow-[0_0_16px_rgba(255,0,127,0.35)]"
                    : "border-white/10 bg-white/[0.06] text-white/75 hover:border-cyan/40 hover:text-cyan"
                }`}
              >
                <DockLabel className="font-mono text-[10px] uppercase tracking-wider">
                  {n.label}
                </DockLabel>
                <DockIcon>
                  <Icon className="h-full w-full" />
                </DockIcon>
              </DockItem>
            );
          })}
        </Dock>
      </nav>
    </>
  );
}
