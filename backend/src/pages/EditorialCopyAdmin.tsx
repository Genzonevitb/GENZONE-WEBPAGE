import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  CheckCircle2,
  Compass,
  Flag,
  Image as ImageIcon,
  Loader2,
  Navigation,
  RotateCcw,
  Save,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react'
import {
  DEFAULT_EDITORIAL_COPY_CMS,
  DEFAULT_NAV_CONFIG_CMS,
  DEFAULT_SCENE1_RUNTIME_CMS,
  DEFAULT_SITE_FLAGS_CMS,
  type CopyPick,
  type CopyVariantMode,
  type EditorialCopyCmsConfig,
  type NavConfigCms,
  type Scene1RuntimeCmsConfig,
  type SiteFlagsCmsConfig,
} from '@/lib/siteConfigDefaults'
import {
  loadSiteConfigEntry,
  publishSiteConfig,
  saveSiteConfigDraft,
} from '@/lib/siteConfigCms'
import { uploadImage } from '@/lib/uploadImage'

type ActiveTab = 'copy' | 'flags' | 'nav' | 'scene1'

const SLIDE_TITLES = [
  '01 · About GenZone',
  '02 · Our Mission',
  '03 · Our Vision',
  '04 · How It Works',
] as const

const FLAG_META: Array<{ key: keyof SiteFlagsCmsConfig; label: string; help: string }> = [
  { key: 'editorialTypeEnabled', label: 'Editorial Typography', help: 'Self-hosted Barlow Condensed + Instrument Sans editorial type system.' },
  { key: 'tunnelFixEnabled', label: 'Center-Origin Tunnel Fix', help: 'Locks Scene 2 camera to Z travel and fades text directly from center.' },
  { key: 'tunnelMobileV3', label: 'Mobile Carved-Wall Pipeline', help: 'Engraved wall textures and touch-stabilized framing on narrow screens.' },
  { key: 'nativeTouchScroll', label: 'Native Touch Scroll Stabilizer', help: 'Prevents mobile URL-bar height jolts and spring pull-backs.' },
  { key: 'scene1HeadlineEnabled', label: 'Scene 1 Particle Headline', help: 'Renders crisp DOM headline that explodes into particles on scroll.' },
  { key: 'scene1FarScreenEnabled', label: 'Scene 1 Far Screen Monitor', help: 'Renders live canvas artwork monitor at the far end of the corridor.' },
  { key: 'scene2Enabled', label: 'Scene 2 4D Tunnel', help: 'Full WebGL corridor + Retro TV showcase (off falls back to 3D cube About).' },
  { key: 'eventsNewspaperEnabled', label: 'Events Newspaper Edition', help: 'Use The GenZone Times broadsheet layout for events.' },
  { key: 'editorialGalleryEnabled', label: 'Editorial Gallery Sequence', help: 'Newspaper split + 3.5s 3D photo tunnel + tilted album wall.' },
  { key: 'galleryParallaxEnabled', label: '3D Parallax Album Viewer', help: 'Opens album cards into 3D parallax unfurling gallery instead of carousel.' },
  { key: 'editorialPanelEnabled', label: 'Editorial Directory & Zig-Zag Cards', help: 'Signal-green faculty, core board, and electric-blue zig-zag lead cards.' },
]

export default function EditorialCopyAdmin() {
  const [tab, setTab] = useState<ActiveTab>('copy')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingPoster, setUploadingPoster] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [missingTable, setMissingTable] = useState(false)
  const [hasDraft, setHasDraft] = useState(false)

  const [copyCfg, setCopyCfg] = useState<EditorialCopyCmsConfig>(() =>
    structuredClone(DEFAULT_EDITORIAL_COPY_CMS),
  )
  const [flagsCfg, setFlagsCfg] = useState<SiteFlagsCmsConfig>(() =>
    structuredClone(DEFAULT_SITE_FLAGS_CMS),
  )
  const [navCfg, setNavCfg] = useState<NavConfigCms>(() =>
    structuredClone(DEFAULT_NAV_CONFIG_CMS),
  )
  const [scene1Cfg, setScene1Cfg] = useState<Scene1RuntimeCmsConfig>(() =>
    structuredClone(DEFAULT_SCENE1_RUNTIME_CMS),
  )

  useEffect(() => {
    void loadAll()
  }, [])

  async function loadAll() {
    setLoading(true)
    try {
      const [cRes, fRes, nRes, sRes] = await Promise.all([
        loadSiteConfigEntry('editorial.copy', DEFAULT_EDITORIAL_COPY_CMS),
        loadSiteConfigEntry('site.flags', DEFAULT_SITE_FLAGS_CMS),
        loadSiteConfigEntry('nav.config', DEFAULT_NAV_CONFIG_CMS),
        loadSiteConfigEntry('scene1.runtime', DEFAULT_SCENE1_RUNTIME_CMS),
      ])
      setCopyCfg(cRes.value)
      setFlagsCfg(fRes.value)
      setNavCfg(nRes.value)
      setScene1Cfg(sRes.value)
      setHasDraft(cRes.hasDraft || fRes.hasDraft || nRes.hasDraft || sRes.hasDraft)
      setMissingTable(cRes.missingTable || fRes.missingTable)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load site CMS configs.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSaveAll(publish: boolean) {
    setSaving(true)
    try {
      const fn = publish ? publishSiteConfig : saveSiteConfigDraft
      await Promise.all([
        fn('editorial.copy', copyCfg),
        fn('site.flags', flagsCfg),
        fn('nav.config', navCfg),
        fn('scene1.runtime', scene1Cfg),
      ])
      setHasDraft(!publish)
      toast.success(publish ? 'Editorial Copy, Flags, Nav & Scene 1 published live!' : 'Draft saved.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save settings.')
    } finally {
      setSaving(false)
    }
  }

  function handleResetActiveTab() {
    if (tab === 'copy') setCopyCfg(structuredClone(DEFAULT_EDITORIAL_COPY_CMS))
    if (tab === 'flags') setFlagsCfg(structuredClone(DEFAULT_SITE_FLAGS_CMS))
    if (tab === 'nav') setNavCfg(structuredClone(DEFAULT_NAV_CONFIG_CMS))
    if (tab === 'scene1') setScene1Cfg(structuredClone(DEFAULT_SCENE1_RUNTIME_CMS))
    toast.info('Reset active tab to factory defaults (click Publish to go live).')
  }

  async function handleUploadAsset(field: 'corridorPosterUrl' | 'fallbackLogoUrl', file: File) {
    const setBusy = field === 'corridorPosterUrl' ? setUploadingPoster : setUploadingLogo
    setBusy(true)
    try {
      const { url } = await uploadImage(file, 'site-media', 1920, 1.5)
      setScene1Cfg((prev) => ({ ...prev, [field]: url }))
      toast.success('Uploaded to site-media bucket.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed — run 21_full_site_backend.sql to create site-media bucket.')
    } finally {
      setBusy(false)
    }
  }

  function renderChoiceEditor(
    label: string,
    choice: { A: string; B: string; pick: CopyPick },
    onChange: (next: { A: string; B: string; pick: CopyPick }) => void,
    options?: Array<{ value: string; text: string }>,
  ) {
    return (
      <div className="rounded-xl border border-border bg-background/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold text-white">{label}</span>
          <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-charcoal p-0.5 font-mono text-[10px]">
            {(['A', 'B'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChange({ ...choice, pick: p })}
                className={`px-2.5 py-1 rounded transition-colors ${
                  choice.pick === p
                    ? 'bg-cyan/20 text-cyan border border-cyan/40'
                    : 'text-muted-foreground hover:text-white'
                }`}
              >
                Use {p}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(['A', 'B'] as const).map((slot) => (
            <label key={slot} className="space-y-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Variant {slot}
              </span>
              {options ? (
                <select
                  value={choice[slot]}
                  onChange={(e) => onChange({ ...choice, [slot]: e.target.value })}
                  className="w-full rounded-lg border border-border bg-sidebar px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
                >
                  {options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.text}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={choice[slot]}
                  onChange={(e) => onChange({ ...choice, [slot]: e.target.value })}
                  className="w-full rounded-lg border border-border bg-sidebar px-3 py-2 font-sans text-sm text-white focus:border-cyan outline-none"
                />
              )}
            </label>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.22em] text-cyan">
            <Sparkles size={14} />
            Unified Site CMS
          </div>
          <h1 className="font-display text-3xl font-black text-white mt-1">
            Editorial Copy, Flags &amp; Navigation
          </h1>
          <p className="font-mono text-xs text-muted-foreground mt-1">
            Manage A/B editorial strings, feature flags, navbar visibility/order, and Scene 1 tuning via{' '}
            <code className="text-white">site_config</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasDraft && (
            <span className="rounded-full border border-yellow/40 bg-yellow/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-yellow">
              Draft Loaded
            </span>
          )}
          <button
            type="button"
            onClick={handleResetActiveTab}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 font-mono text-xs text-muted-foreground hover:text-white"
          >
            <RotateCcw size={13} /> Reset Tab
          </button>
          <button
            type="button"
            onClick={() => void handleSaveAll(false)}
            disabled={saving || loading}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-charcoal px-4 py-2 font-mono text-xs text-white hover:border-cyan/50 disabled:opacity-50"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => void handleSaveAll(true)}
            disabled={saving || loading}
            className="inline-flex items-center gap-2 rounded-xl border border-cyan/50 bg-cyan/15 px-4 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 disabled:opacity-50"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
            Publish Live
          </button>
        </div>
      </div>

      {missingTable && (
        <div className="rounded-2xl border border-yellow/45 bg-yellow/10 p-4 font-mono text-xs text-yellow">
          Table <code className="text-white">site_config</code> not initialized on this Supabase project yet. Run{' '}
          <code className="px-1.5 py-0.5 rounded bg-black/40 text-white">database/21_full_site_backend.sql</code>{' '}
          before publishing.
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { id: 'copy', label: 'Editorial Copy & A/B', icon: Type },
            { id: 'flags', label: 'Feature Flags', icon: Flag },
            { id: 'nav', label: 'Navbar Links', icon: Navigation },
            { id: 'scene1', label: 'Scene 1 & Easter Egg', icon: Compass },
          ] as const
        ).map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 font-mono text-xs transition-all ${
                tab === t.id
                  ? 'border-cyan/60 bg-cyan/15 text-cyan'
                  : 'border-border bg-charcoal text-muted-foreground hover:text-white'
              }`}
            >
              <Icon size={14} />
              {t.label}
            </button>
          )
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground font-mono text-xs gap-2">
          <Loader2 size={16} className="animate-spin" /> Loading site configs…
        </div>
      ) : (
        <>
          {tab === 'copy' && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">
                      Active Variant Mode
                    </h2>
                    <p className="font-mono text-xs text-muted-foreground">
                      Choose per-field picks below, or force all fields to Variant A or B globally (URL <code className="text-white">?copy=A</code> / <code className="text-white">?copy=B</code> still overrides temporarily for testing).
                    </p>
                  </div>
                  <div className="inline-flex rounded-xl border border-border bg-background p-1 font-mono text-xs">
                    {(['picked', 'A', 'B'] as CopyVariantMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setCopyCfg((p) => ({ ...p, activeVariant: mode }))}
                        className={`px-3 py-1.5 rounded-lg transition-colors ${
                          copyCfg.activeVariant === mode
                            ? 'bg-pink/20 text-pink border border-pink/40'
                            : 'text-muted-foreground hover:text-white'
                        }`}
                      >
                        {mode === 'picked' ? 'Per-Field Picks' : `Force ${mode}`}
                      </button>
                    ))}
                  </div>
                </div>

                {renderChoiceEditor('About Section Intro Subtitle', copyCfg.introSubtitle, (next) =>
                  setCopyCfg((p) => ({ ...p, introSubtitle: next })),
                )}
              </section>

              <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-5">
                <h2 className="font-display text-lg font-bold text-white">Tunnel Slides</h2>
                {SLIDE_TITLES.map((title, idx) => {
                  const slide = copyCfg.slides[idx] ?? DEFAULT_EDITORIAL_COPY_CMS.slides[idx]!
                  const updateSlide = (patch: Partial<typeof slide>) =>
                    setCopyCfg((prev) => {
                      const nextSlides = [...prev.slides]
                      nextSlides[idx] = { ...slide, ...patch }
                      return { ...prev, slides: nextSlides }
                    })
                  return (
                    <div key={title} className="space-y-3 border-t border-border/60 pt-4 first:border-t-0 first:pt-0">
                      <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan">
                        {title}
                      </h3>
                      {renderChoiceEditor('Kicker Label', slide.kickerLabel, (v) =>
                        updateSlide({ kickerLabel: v }),
                      )}
                      {renderChoiceEditor('Editorial Subhead', slide.subhead, (v) =>
                        updateSlide({ subhead: v }),
                      )}
                      {renderChoiceEditor('Fallback Card Teaser', slide.fallbackTeaser, (v) =>
                        updateSlide({ fallbackTeaser: v }),
                      )}
                    </div>
                  )
                })}
              </section>

              <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">Leadership &amp; Panel Station</h2>
                {renderChoiceEditor('Kicker Label', copyCfg.leadership.kickerLabel, (v) =>
                  setCopyCfg((p) => ({ ...p, leadership: { ...p.leadership, kickerLabel: v } })),
                )}
                {renderChoiceEditor('Heading', copyCfg.leadership.heading, (v) =>
                  setCopyCfg((p) => ({ ...p, leadership: { ...p.leadership, heading: v } })),
                )}
                {renderChoiceEditor('Subtitle', copyCfg.leadership.subtitle, (v) =>
                  setCopyCfg((p) => ({ ...p, leadership: { ...p.leadership, subtitle: v } })),
                )}
                {renderChoiceEditor(
                  'Counter Format Mode',
                  copyCfg.leadership.counterMode,
                  (v) =>
                    setCopyCfg((p) => ({
                      ...p,
                      leadership: {
                        ...p.leadership,
                        counterMode: v as EditorialCopyCmsConfig['leadership']['counterMode'],
                      },
                    })),
                  [
                    { value: 'role-fraction', text: 'Role + Fraction ("President (1 of 3)")' },
                    { value: 'plain-count', text: 'Plain Count ("1 of 3")' },
                  ],
                )}
              </section>

              <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">Gallery Stage Hero &amp; Heading</h2>
                {renderChoiceEditor('Kicker Prefix', copyCfg.gallery.kickerPrefix, (v) =>
                  setCopyCfg((p) => ({ ...p, gallery: { ...p.gallery, kickerPrefix: v } })),
                )}
                {renderChoiceEditor('Main Script / Display Heading', copyCfg.gallery.heading, (v) =>
                  setCopyCfg((p) => ({ ...p, gallery: { ...p.gallery, heading: v } })),
                )}
                {renderChoiceEditor(
                  'Open Hint Mode',
                  copyCfg.gallery.hintMode,
                  (v) =>
                    setCopyCfg((p) => ({
                      ...p,
                      gallery: {
                        ...p.gallery,
                        hintMode: v as EditorialCopyCmsConfig['gallery']['hintMode'],
                      },
                    })),
                  [
                    { value: 'album-first', text: 'Album-first ("Open General (16 photos)")' },
                    { value: 'count-first', text: 'Count-first ("16 photos · Open gallery")' },
                  ],
                )}
                {renderChoiceEditor('CTA Label', copyCfg.gallery.ctaLabel, (v) =>
                  setCopyCfg((p) => ({ ...p, gallery: { ...p.gallery, ctaLabel: v } })),
                )}
              </section>
            </div>
          )}

          {tab === 'flags' && (
            <section className="rounded-2xl border border-border bg-charcoal p-5 divide-y divide-border/60">
              {FLAG_META.map((item) => {
                const enabled = flagsCfg[item.key]
                return (
                  <div key={item.key} className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-xs font-semibold text-white">{item.label}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{item.help}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFlagsCfg((p) => ({ ...p, [item.key]: !enabled }))}
                      aria-pressed={enabled}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        enabled ? 'bg-cyan' : 'bg-border'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                )
              })}
            </section>
          )}

          {tab === 'nav' && (
            <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-3">
              <p className="font-mono text-xs text-muted-foreground mb-2">
                Customize Dock navbar labels, toggle section pills on/off, or reorder sequence.
              </p>
              {navCfg.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-3.5"
                >
                  <code className="w-20 font-mono text-[11px] text-cyan">#{item.id}</code>
                  <input
                    value={item.label}
                    onChange={(e) =>
                      setNavCfg((prev) => ({
                        items: prev.items.map((it, i) =>
                          i === idx ? { ...it, label: e.target.value } : it,
                        ),
                      }))
                    }
                    className="flex-1 min-w-[160px] rounded-lg border border-border bg-sidebar px-3 py-1.5 font-sans text-sm text-white focus:border-cyan outline-none"
                  />
                  <label className="inline-flex items-center gap-2 font-mono text-xs text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.visible}
                      onChange={(e) =>
                        setNavCfg((prev) => ({
                          items: prev.items.map((it, i) =>
                            i === idx ? { ...it, visible: e.target.checked } : it,
                          ),
                        }))
                      }
                    />
                    Visible
                  </label>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setNavCfg((prev) => {
                          const items = [...prev.items]
                          ;[items[idx - 1], items[idx]] = [items[idx]!, items[idx - 1]!]
                          return { items }
                        })
                      }
                      className="rounded-lg border border-border px-2 py-1 font-mono text-xs text-muted-foreground hover:text-white disabled:opacity-30"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={idx === navCfg.items.length - 1}
                      onClick={() =>
                        setNavCfg((prev) => {
                          const items = [...prev.items]
                          ;[items[idx], items[idx + 1]] = [items[idx + 1]!, items[idx]!]
                          return { items }
                        })
                      }
                      className="rounded-lg border border-border px-2 py-1 font-mono text-xs text-muted-foreground hover:text-white disabled:opacity-30"
                    >
                      ↓
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}

          {tab === 'scene1' && (
            <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Corridor Fallback Poster URL
                  </span>
                  <div className="flex gap-2">
                    <input
                      value={scene1Cfg.corridorPosterUrl}
                      onChange={(e) =>
                        setScene1Cfg((p) => ({ ...p, corridorPosterUrl: e.target.value }))
                      }
                      className="flex-1 rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
                    />
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-cyan/40 bg-cyan/10 px-3 py-2 font-mono text-xs text-cyan cursor-pointer hover:bg-cyan/20">
                      {uploadingPoster ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) void handleUploadAsset('corridorPosterUrl', f)
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Hero Fallback Raster Logo URL
                  </span>
                  <div className="flex gap-2">
                    <input
                      value={scene1Cfg.fallbackLogoUrl}
                      onChange={(e) =>
                        setScene1Cfg((p) => ({ ...p, fallbackLogoUrl: e.target.value }))
                      }
                      className="flex-1 rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
                    />
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-cyan/40 bg-cyan/10 px-3 py-2 font-mono text-xs text-cyan cursor-pointer hover:bg-cyan/20">
                      {uploadingLogo ? <Loader2 size={13} className="animate-spin" /> : <ImageIcon size={13} />}
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) void handleUploadAsset('fallbackLogoUrl', f)
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(
                  [
                    { key: 'ribbonOpacityDesktop', label: 'Ribbon Opacity (Desktop)', step: 0.01, min: 0, max: 1 },
                    { key: 'ribbonOpacityMobile', label: 'Ribbon Opacity (Mobile)', step: 0.01, min: 0, max: 1 },
                    { key: 'grainOpacity', label: 'Film Grain Opacity', step: 0.005, min: 0, max: 0.25 },
                    { key: 'fogDensity', label: 'Fog Density', step: 0.00002, min: 0, max: 0.01 },
                    { key: 'farScreenBrightness', label: 'Far Screen Brightness', step: 0.02, min: 0, max: 1 },
                    { key: 'easterEggDismissMs', label: 'Easter Egg Auto-Dismiss (ms)', step: 250, min: 1500, max: 30000 },
                  ] as const
                ).map((num) => (
                  <label key={num.key} className="space-y-1">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {num.label}
                    </span>
                    <input
                      type="number"
                      step={num.step}
                      min={num.min}
                      max={num.max}
                      value={scene1Cfg[num.key]}
                      onChange={(e) =>
                        setScene1Cfg((p) => ({
                          ...p,
                          [num.key]: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
                    />
                  </label>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
