import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { CheckCircle2, Loader2, RotateCcw, Save, Sliders } from 'lucide-react'
import {
  DEFAULT_FEEDBACK_FORM_CMS,
  DEFAULT_GALLERY_EDITORIAL_CMS,
  DEFAULT_PANEL_EDITORIAL_CMS,
  type FeedbackFormCmsConfig,
  type GalleryEditorialCmsConfig,
  type PanelEditorialCmsConfig,
} from '@/lib/siteConfigDefaults'
import {
  loadSiteConfigEntry,
  publishSiteConfig,
  saveSiteConfigDraft,
} from '@/lib/siteConfigCms'

export default function SectionEditorialControls() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [hasDraft, setHasDraft] = useState(false)

  const [galleryCfg, setGalleryCfg] = useState<GalleryEditorialCmsConfig>(() =>
    structuredClone(DEFAULT_GALLERY_EDITORIAL_CMS),
  )
  const [panelCfg, setPanelCfg] = useState<PanelEditorialCmsConfig>(() =>
    structuredClone(DEFAULT_PANEL_EDITORIAL_CMS),
  )
  const [feedbackCfg, setFeedbackCfg] = useState<FeedbackFormCmsConfig>(() =>
    structuredClone(DEFAULT_FEEDBACK_FORM_CMS),
  )

  useEffect(() => {
    void loadAll()
  }, [])

  async function loadAll() {
    setLoading(true)
    try {
      const [g, p, f] = await Promise.all([
        loadSiteConfigEntry('gallery.editorial', DEFAULT_GALLERY_EDITORIAL_CMS),
        loadSiteConfigEntry('panel.editorial', DEFAULT_PANEL_EDITORIAL_CMS),
        loadSiteConfigEntry('feedback.form', DEFAULT_FEEDBACK_FORM_CMS),
      ])
      setGalleryCfg(g.value)
      setPanelCfg(p.value)
      setFeedbackCfg(f.value)
      setHasDraft(g.hasDraft || p.hasDraft || f.hasDraft)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load section controls.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSaveAll(publish: boolean) {
    setSaving(true)
    try {
      const fn = publish ? publishSiteConfig : saveSiteConfigDraft
      await Promise.all([
        fn('gallery.editorial', galleryCfg),
        fn('panel.editorial', panelCfg),
        fn('feedback.form', feedbackCfg),
      ])
      setHasDraft(!publish)
      toast.success(publish ? 'Gallery, Panel & Feedback labels published live!' : 'Draft saved.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 pt-4 border-t border-border">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan">
            <Sliders size={13} /> Extended Section Labels (site_config)
          </div>
          <h2 className="font-display text-xl font-bold text-white mt-0.5">
            Gallery Stage Controls, Panel Directory Badges &amp; Feedback Form
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasDraft && (
            <span className="rounded-full border border-yellow/40 bg-yellow/10 px-2.5 py-0.5 font-mono text-[10px] text-yellow">
              Draft
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setGalleryCfg(structuredClone(DEFAULT_GALLERY_EDITORIAL_CMS))
              setPanelCfg(structuredClone(DEFAULT_PANEL_EDITORIAL_CMS))
              setFeedbackCfg(structuredClone(DEFAULT_FEEDBACK_FORM_CMS))
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-muted-foreground hover:text-white"
          >
            <RotateCcw size={12} /> Reset Defaults
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void handleSaveAll(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-charcoal px-3.5 py-2 font-mono text-xs text-white hover:border-cyan/50 disabled:opacity-50"
          >
            {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void handleSaveAll(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan/50 bg-cyan/15 px-3.5 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 disabled:opacity-50"
          >
            {saving ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
            Publish Live
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-8 flex justify-center text-muted-foreground">
          <Loader2 size={18} className="animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {/* Gallery Stage 2 & 3 */}
          <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan">
              Gallery Stage 2/3 &amp; Album Labels (gallery.editorial)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  3D Tunnel Duration (ms)
                </span>
                <input
                  type="number"
                  min={1000}
                  max={12000}
                  step={100}
                  value={galleryCfg.tunnelDurationMs}
                  onChange={(e) =>
                    setGalleryCfg((p) => ({ ...p, tunnelDurationMs: Number(e.target.value) || 3500 }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
                />
              </label>
              {(
                [
                  { key: 'defaultAlbumTitle', label: 'Default Album Title' },
                  { key: 'backButtonLabel', label: 'Back to Tunnel Button' },
                  { key: 'replayButtonLabel', label: 'Replay Wall Button' },
                  { key: 'tiltButtonLabel', label: '3D Angle Toggle Label' },
                  { key: 'closeButtonLabel', label: 'Close Album Button' },
                  { key: 'emptyAlbumText', label: 'Empty Album Message' },
                ] as const
              ).map((f) => (
                <label key={f.key} className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {f.label}
                  </span>
                  <input
                    value={galleryCfg[f.key]}
                    onChange={(e) => setGalleryCfg((p) => ({ ...p, [f.key]: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-xs text-white focus:border-cyan outline-none"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Panel Editorial Directory */}
          <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan">
              Panel Editorial Directory Labels (panel.editorial)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {(
                [
                  { key: 'facultyKicker', label: 'Faculty Group Kicker' },
                  { key: 'facultyCountSuffix', label: 'Faculty Count Suffix' },
                  { key: 'facultyLocationTag', label: 'Faculty Card Campus Tag' },
                  { key: 'facultyCtaLabel', label: 'Faculty Card CTA Label' },
                  { key: 'coreKicker', label: 'Executive Group Kicker' },
                  { key: 'coreHeading', label: 'Executive Group Heading' },
                  { key: 'coreCountSuffix', label: 'Executive Count Suffix' },
                  { key: 'teamsKicker', label: 'Teams Group Kicker' },
                  { key: 'teamsHeading', label: 'Teams Group Heading' },
                  { key: 'teamsCountSuffix', label: 'Teams Count Suffix' },
                  { key: 'leadBadgeLabel', label: 'Team Lead Badge' },
                  { key: 'coLeadBadgeLabel', label: 'Team Co-Lead Badge' },
                ] as const
              ).map((f) => (
                <label key={f.key} className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {f.label}
                  </span>
                  <input
                    value={panelCfg[f.key]}
                    onChange={(e) => setPanelCfg((p) => ({ ...p, [f.key]: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-xs text-white focus:border-cyan outline-none"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Feedback Form & Easter Egg Hint */}
          <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-4">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan">
              Feedback Form Labels &amp; Easter Egg Footer Hint (feedback.form)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="sm:col-span-2 lg:col-span-3 space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  Feedback Categories (comma-separated)
                </span>
                <input
                  value={feedbackCfg.kinds.join(', ')}
                  onChange={(e) =>
                    setFeedbackCfg((p) => ({
                      ...p,
                      kinds: e.target.value
                        .split(',')
                        .map((k) => k.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
                />
              </label>
              {(
                [
                  { key: 'namePlaceholder', label: 'Name Input Placeholder' },
                  { key: 'emailPlaceholder', label: 'Email Input Placeholder' },
                  { key: 'messagePlaceholder', label: 'Message Input Placeholder' },
                  { key: 'submitLabel', label: 'Submit Button Label' },
                  { key: 'sendingLabel', label: 'Submitting Button Label' },
                  { key: 'successTemplate', label: 'Success Toast ({name}, {kind})' },
                  { key: 'easterEggFooterHint', label: 'Easter Egg Close Hint' },
                ] as const
              ).map((f) => (
                <label key={f.key} className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    {f.label}
                  </span>
                  <input
                    value={feedbackCfg[f.key]}
                    onChange={(e) => setFeedbackCfg((p) => ({ ...p, [f.key]: e.target.value }))}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-xs text-white focus:border-cyan outline-none"
                  />
                </label>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
