import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  DEFAULT_SCENE2_TV_CMS,
  type Scene2TvCmsConfig,
  type TvChannelCms,
} from '@/lib/siteConfigDefaults'
import {
  loadSiteConfigEntry,
  publishSiteConfig,
  saveSiteConfigDraft,
} from '@/lib/siteConfigCms'
import { uploadImage } from '@/lib/uploadImage'

interface Props {
  heading: string
  autoplay: boolean
  onSyncTopSettings?: (heading: string, autoplay: boolean) => void
}

export default function Scene2TvRuntimePanel({
  heading,
  autoplay,
  onSyncTopSettings,
}: Props) {
  const [cfg, setCfg] = useState<Scene2TvCmsConfig>(() => structuredClone(DEFAULT_SCENE2_TV_CMS))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [hasDraft, setHasDraft] = useState(false)
  const [uploadingFluid, setUploadingFluid] = useState(false)
  const [uploadingBackdrop, setUploadingBackdrop] = useState(false)

  useEffect(() => {
    void load()
  }, [])

  async function load() {
    setLoading(true)
    try {
      const res = await loadSiteConfigEntry('scene2.tv', DEFAULT_SCENE2_TV_CMS)
      setCfg(res.value)
      setHasDraft(res.hasDraft)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load scene2.tv config.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSave(publish: boolean) {
    setSaving(true)
    try {
      const payload: Scene2TvCmsConfig = {
        ...cfg,
        heading: heading.trim() || cfg.heading,
        autoplay,
      }
      if (publish) await publishSiteConfig('scene2.tv', payload)
      else await saveSiteConfigDraft('scene2.tv', payload)
      setCfg(payload)
      setHasDraft(!publish)
      onSyncTopSettings?.(payload.heading, payload.autoplay)
      toast.success(publish ? 'TV artwork, channels & hints published live!' : 'TV CMS draft saved.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save scene2.tv.')
    } finally {
      setSaving(false)
    }
  }

  async function uploadAsset(field: 'fluidImageUrl' | 'studioBackdropUrl', file: File) {
    const setBusy = field === 'fluidImageUrl' ? setUploadingFluid : setUploadingBackdrop
    setBusy(true)
    try {
      const { url } = await uploadImage(file, 'site-media', 1920, 1.5)
      setCfg((p) => ({ ...p, [field]: url }))
      toast.success('Uploaded image to site-media bucket.')
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Upload failed — run database/21_full_site_backend.sql first.',
      )
    } finally {
      setBusy(false)
    }
  }

  function updateChannel(idx: number, patch: Partial<TvChannelCms>) {
    setCfg((prev) => ({
      ...prev,
      channels: prev.channels.map((ch, i) => (i === idx ? { ...ch, ...patch } : ch)),
    }))
  }

  function addChannel() {
    const nextNum = String(cfg.channels.length + 1).padStart(2, '0')
    setCfg((prev) => ({
      ...prev,
      channels: [
        ...prev.channels,
        {
          code: `CH ${nextNum}`,
          label: 'NEW CHANNEL',
          filter: 'saturate(1.1) contrast(1.06)',
          tint: 'radial-gradient(circle at 50% 50%, rgba(0,224,255,0.18), transparent 80%)',
        },
      ],
    }))
  }

  return (
    <section className="rounded-2xl border border-border bg-charcoal p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-cyan">
            <Sparkles size={13} /> scene2.tv · Full Studio &amp; Channel CMS
          </div>
          <h2 className="font-display text-lg font-bold text-white mt-0.5">
            TV Screen Artwork, Channels &amp; Interface Hints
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
            onClick={() => setCfg(structuredClone(DEFAULT_SCENE2_TV_CMS))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-muted-foreground hover:text-white"
          >
            <RotateCcw size={12} /> Reset
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void handleSave(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3.5 py-2 font-mono text-xs text-white hover:border-cyan/50 disabled:opacity-50"
          >
            {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void handleSave(true)}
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
        <div className="space-y-5">
          {/* Artwork URLs + Upload */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                CRT Fluid Screen Artwork URL
              </span>
              <div className="flex gap-2">
                <input
                  value={cfg.fluidImageUrl}
                  onChange={(e) => setCfg((p) => ({ ...p, fluidImageUrl: e.target.value }))}
                  className="flex-1 rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
                />
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-cyan/40 bg-cyan/10 px-3 py-2 font-mono text-xs text-cyan cursor-pointer hover:bg-cyan/20">
                  {uploadingFluid ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) void uploadAsset('fluidImageUrl', f)
                    }}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                Studio Backdrop Image URL
              </span>
              <div className="flex gap-2">
                <input
                  value={cfg.studioBackdropUrl}
                  onChange={(e) => setCfg((p) => ({ ...p, studioBackdropUrl: e.target.value }))}
                  className="flex-1 rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
                />
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-cyan/40 bg-cyan/10 px-3 py-2 font-mono text-xs text-cyan cursor-pointer hover:bg-cyan/20">
                  {uploadingBackdrop ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                  Upload
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) void uploadAsset('studioBackdropUrl', f)
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Hints & Re-enter button */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(
              [
                { key: 'offHint', label: 'Powered-Off Dial Hint' },
                { key: 'pausedHint', label: 'Paused Dial Hint' },
                { key: 'activeHint', label: 'Active Dial Hint' },
                { key: 'reenterButtonLabel', label: 'Re-enter Tunnel Button Label' },
              ] as const
            ).map((f) => (
              <label key={f.key} className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                  {f.label}
                </span>
                <input
                  value={cfg[f.key]}
                  onChange={(e) => setCfg((p) => ({ ...p, [f.key]: e.target.value }))}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-sans text-xs text-white focus:border-cyan outline-none"
                />
              </label>
            ))}
          </div>

          {/* Broadcast Channels */}
          <div className="space-y-3 border-t border-border/60 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan">
                TV Channels ({cfg.channels.length})
              </h3>
              <button
                type="button"
                onClick={addChannel}
                className="inline-flex items-center gap-1 rounded-lg border border-cyan/40 bg-cyan/10 px-2.5 py-1 font-mono text-[10px] text-cyan hover:bg-cyan/20"
              >
                <Plus size={12} /> Add Channel
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cfg.channels.map((ch, idx) => (
                <div
                  key={`${ch.code}-${idx}`}
                  className="rounded-xl border border-border bg-background p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      value={ch.code}
                      onChange={(e) => updateChannel(idx, { code: e.target.value })}
                      className="w-24 rounded-lg border border-border bg-sidebar px-2.5 py-1 font-mono text-xs text-cyan focus:border-cyan outline-none"
                      placeholder="CH 01"
                    />
                    <input
                      value={ch.label}
                      onChange={(e) => updateChannel(idx, { label: e.target.value })}
                      className="flex-1 rounded-lg border border-border bg-sidebar px-2.5 py-1 font-mono text-xs text-white focus:border-cyan outline-none"
                      placeholder="RGB FLOW"
                    />
                    {cfg.channels.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setCfg((p) => ({
                            ...p,
                            channels: p.channels.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1 text-muted-foreground hover:text-pink"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                  <input
                    value={ch.filter}
                    onChange={(e) => updateChannel(idx, { filter: e.target.value })}
                    className="w-full rounded-lg border border-border bg-sidebar px-2.5 py-1 font-mono text-[11px] text-white/80 focus:border-cyan outline-none"
                    placeholder="CSS filter (e.g. saturate(1.08) contrast(1.04))"
                  />
                  <input
                    value={ch.tint}
                    onChange={(e) => updateChannel(idx, { tint: e.target.value })}
                    className="w-full rounded-lg border border-border bg-sidebar px-2.5 py-1 font-mono text-[11px] text-white/80 focus:border-cyan outline-none"
                    placeholder="CSS gradient overlay"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
