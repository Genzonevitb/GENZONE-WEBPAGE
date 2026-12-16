import { useEffect, useState } from 'react'
import { useMotionValue } from 'motion/react'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'
import {
  AlertCircle,
  Orbit,
  Play,
  Pause,
  RotateCcw,
  Save,
  UploadCloud,
} from 'lucide-react'
import {
  DEFAULT_HERO_SCROLL3D_CONFIG,
  mergeHeroScroll3DConfig,
  SCROLL3D_PRESETS,
  Scroll3D,
  Scroll3DEmerge,
  Scroll3DLayer,
  Scroll3DStage,
  Scroll3DWord,
  type Scroll3DConfig,
  type Scroll3DLayerConfig,
  type Scroll3DMobileMode,
  type Scroll3DPreset,
} from '@/components/Scroll3D'

type EditableLayerKey = 'words' | 'logo' | 'glow' | 'sparkles'

const PRESET_OPTIONS: Array<{ id: Scroll3DPreset; label: string; desc: string }> = [
  { id: 'fly-through', label: 'Fly-through', desc: 'Staggered words rush past camera' },
  { id: 'zoom-in', label: 'Zoom-in', desc: 'Centered deep focal pull' },
  { id: 'tunnel', label: 'Tunnel', desc: 'High-depth steep parallax rush' },
  { id: 'subtle', label: 'Subtle', desc: 'Gentle editorial depth drift' },
]

const LAYER_LABELS: Record<EditableLayerKey, string> = {
  words: 'Headline Words (Near)',
  logo: 'Hero Logo (Mid)',
  glow: 'Glow Blobs (Far)',
  sparkles: 'Sparkles & Shapes (Nearest)',
}

function RangeField({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (val: number) => void
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 font-mono text-xs">
        <span className="text-muted-foreground uppercase tracking-wider">{label}</span>
        <span className="text-cyan font-semibold tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-cyan cursor-pointer"
      />
    </div>
  )
}

function HeroScroll3DLivePreview({
  config,
  progressValue,
  logoUrl,
}: {
  config: Scroll3DConfig
  progressValue: number
  logoUrl: string | null
}) {
  const mv = useMotionValue(progressValue)
  useEffect(() => {
    mv.set(progressValue)
  }, [mv, progressValue])

  const previewLines = [
    ['NOT', 'ANOTHER'],
    ['CLUB.', 'THIS', 'IS'],
    ['GENZONE.'],
  ]
  const totalWords = 6

  return (
    <div className="relative h-[340px] w-full overflow-hidden rounded-xl border border-white/15 bg-[#050505]">
      <Scroll3D config={config} ready={true} progressOverride={mv}>
        <Scroll3DStage
          preview
          ariaLabel="Hero 3D Scroll preview"
          className="flex flex-col justify-center px-5 py-6"
        >
          <Scroll3DLayer layer="glow" className="pointer-events-none absolute inset-0">
            <div className="absolute -left-16 top-4 h-44 w-44 rounded-full bg-[#ff168a]/30 blur-[56px]" />
            <div className="absolute -right-12 bottom-0 h-40 w-40 rounded-full bg-[#00d9ff]/25 blur-[56px]" />
          </Scroll3DLayer>

          <Scroll3DLayer layer="sparkles" className="pointer-events-none absolute inset-0">
            <span className="absolute left-[10%] top-[18%] h-3 w-3 rotate-12 border border-[#00d9ff]" />
            <span className="absolute bottom-[16%] left-[44%] h-2.5 w-2.5 rounded-full bg-[#ffd500]" />
            <span className="absolute right-[12%] top-[16%] font-display text-lg text-[#ff168a]">
              ✦
            </span>
          </Scroll3DLayer>

          <div
            className="relative z-10 grid w-full grid-cols-[1.25fr_0.9fr] items-center gap-4"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <div style={{ transformStyle: 'preserve-3d' }}>
              <h2 className="font-display text-xl sm:text-2xl font-black leading-[0.95] tracking-tight text-white">
                {(() => {
                  let running = 0
                  return previewLines.map((words, lineIdx) => (
                    <span key={lineIdx} className="block">
                      {words.map((w, wi) => {
                        const idx = running++
                        const cls =
                          lineIdx === 1
                            ? 'text-transparent [-webkit-text-stroke:1px_#f7f7f7]'
                            : lineIdx === 2
                              ? 'text-transparent bg-clip-text bg-gradient-to-r from-[#00d9ff] via-[#ff168a] to-[#ffd500]'
                              : ''
                        return (
                          <span key={`${lineIdx}-${wi}`}>
                            <Scroll3DWord
                              index={idx}
                              totalWords={totalWords}
                              className={`inline-block whitespace-nowrap ${cls}`}
                            >
                              {w}
                            </Scroll3DWord>
                            {wi < words.length - 1 ? ' ' : ''}
                          </span>
                        )
                      })}
                    </span>
                  ))
                })()}
              </h2>
              <p className="mt-3 text-[11px] leading-snug text-white/60">
                Where creativity gets louder, ideas get bolder.
              </p>
            </div>

            <Scroll3DLayer layer="logo" className="relative mx-auto w-28 sm:w-32">
              {logoUrl ? (
                <div
                  className="aspect-square w-full overflow-hidden rounded-full"
                  style={{ borderRadius: '50%', overflow: 'hidden' }}
                >
                  <img
                    src={logoUrl}
                    alt="GenZone preview logo"
                    className="h-full w-full rounded-full object-cover mix-blend-screen"
                  />
                </div>
              ) : (
                <div className="flex aspect-square items-center justify-center rounded-full border border-white/15 bg-white/[0.04]">
                  <span className="font-display text-sm font-black text-white">
                    GEN<span className="text-pink">ZONE</span>
                  </span>
                </div>
              )}
            </Scroll3DLayer>
          </div>
        </Scroll3DStage>

        <Scroll3DEmerge preview>
          <div className="mx-6 w-full rounded-2xl border border-pink/45 bg-charcoal/95 p-5 text-center shadow-[0_0_28px_rgba(255,22,138,0.2)]">
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-cyan">
              01 — About GenZone
            </p>
            <p className="mt-2 font-display text-base font-black uppercase text-white">
              A playground for people who make things.
            </p>
          </div>
        </Scroll3DEmerge>
      </Scroll3D>
    </div>
  )
}

export default function HeroScroll3DAdmin() {
  const [config, setConfig] = useState<Scroll3DConfig>(DEFAULT_HERO_SCROLL3D_CONFIG)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [hasDraft, setHasDraft] = useState(false)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)

  const [previewProgress, setPreviewProgress] = useState(0)
  const [autoPlay, setAutoPlay] = useState(false)
  const [activeLayerTab, setActiveLayerTab] = useState<EditableLayerKey>('words')

  useEffect(() => {
    fetchConfig()
    fetchLogo()
  }, [])

  useEffect(() => {
    if (!autoPlay) return
    let frame: number
    let prev = performance.now()
    const loop = (now: number) => {
      const dt = (now - prev) / 1000
      prev = now
      setPreviewProgress((p) => (p + dt * 0.28) % 1.01)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [autoPlay])

  async function fetchLogo() {
    try {
      const { data } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'logo_url')
        .maybeSingle()
      if (data?.value) setLogoUrl(data.value as string)
    } catch {
      // silent fallback
    }
  }

  async function fetchConfig() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('site_config')
        .select('*')
        .eq('key', 'hero.scroll3d')

      if (error) throw error
      if (data && data.length > 0) {
        const draftRow = data.find((r) => r.status === 'draft')
        const pubRow = data.find((r) => r.status === 'published')
        if (draftRow?.value) {
          setConfig(mergeHeroScroll3DConfig(draftRow.value))
          setHasDraft(true)
        } else if (pubRow?.value) {
          setConfig(mergeHeroScroll3DConfig(pubRow.value))
          setHasDraft(false)
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      console.warn('Silent fallback on hero.scroll3d fetch:', msg)
    } finally {
      setLoading(false)
    }
  }

  function applyPreset(presetId: Scroll3DPreset) {
    const p = SCROLL3D_PRESETS[presetId]
    setConfig((prev) => ({
      ...prev,
      preset: presetId,
      intensity: p.intensity,
      depth: p.depth,
      perspective: p.perspective,
      wordStagger: p.wordStagger,
      rotationAmount: p.rotationAmount,
      fadeAmount: p.fadeAmount,
      blurAmount: p.blurAmount,
      layers: {
        ...prev.layers,
        logo: { ...prev.layers.logo, zEnd: p.logoZEnd, scaleEnd: p.logoScaleEnd },
        words: { ...prev.layers.words, zEnd: p.wordsZEnd, scaleEnd: p.wordsScaleEnd },
        sparkles: { ...prev.layers.sparkles, zEnd: p.sparklesZEnd },
      },
    }))
  }

  function updateLayer(layer: EditableLayerKey, patch: Partial<Scroll3DLayerConfig>) {
    setConfig((prev) => ({
      ...prev,
      layers: {
        ...prev.layers,
        [layer]: {
          ...prev.layers[layer],
          ...patch,
        },
      },
    }))
  }

  async function handleSaveDraft() {
    setSaving(true)
    try {
      const { error } = await supabase.from('site_config').upsert(
        {
          key: 'hero.scroll3d',
          status: 'draft',
          value: config,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key,status' },
      )
      if (error) throw error
      setHasDraft(true)
      toast.success('Hero 3D Scroll saved as draft!')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      toast.error('Failed to save draft: ' + msg)
    } finally {
      setSaving(false)
    }
  }

  async function handlePublish() {
    setPublishing(true)
    try {
      const now = new Date().toISOString()
      const { error } = await supabase.from('site_config').upsert(
        {
          key: 'hero.scroll3d',
          status: 'published',
          value: config,
          updated_at: now,
        },
        { onConflict: 'key,status' },
      )
      if (error) throw error

      await supabase
        .from('site_config')
        .delete()
        .eq('key', 'hero.scroll3d')
        .eq('status', 'draft')

      setHasDraft(false)
      toast.success('Hero 3D Scroll published live!')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      toast.error('Failed to publish: ' + msg)
    } finally {
      setPublishing(false)
    }
  }

  function handleResetDefaults() {
    setConfig(DEFAULT_HERO_SCROLL3D_CONFIG)
    toast.info('Reset Hero 3D Scroll fields to defaults (Save Draft or Publish to persist).')
  }

  if (loading) {
    return (
      <div className="p-6 md:p-10 max-w-6xl mx-auto">
        <div className="animate-pulse space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 bg-charcoal rounded-2xl border border-border" />
          ))}
        </div>
      </div>
    )
  }

  const activeLayer = config.layers[activeLayerTab]

  return (
    <div className="p-6 md:p-10 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs text-cyan tracking-[0.3em] uppercase mb-2">
            06 — Hero → 3D Scroll
          </p>
          <h1 className="font-display text-3xl font-black uppercase flex items-center gap-3">
            <Orbit className="text-pink" size={28} />
            Hero 3D Scroll
          </h1>
          <p className="text-muted-foreground text-sm mt-2">
            Control the sticky scroll-driven 3D fly-through effect and depth emergence into About.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasDraft && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-yellow/50 bg-yellow/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-yellow">
              <AlertCircle size={12} /> Draft pending
            </span>
          )}
          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border font-mono text-xs uppercase tracking-wider text-muted-foreground hover:text-white transition-colors"
          >
            <RotateCcw size={13} /> Reset defaults
          </button>
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-cyan/50 text-cyan font-mono text-xs uppercase tracking-wider hover:bg-cyan/10 disabled:opacity-40 transition-colors"
          >
            <Save size={13} /> {saving ? 'Saving…' : 'Save Draft'}
          </button>
          <button
            type="button"
            onClick={handlePublish}
            disabled={publishing}
            className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-cyan text-background font-mono text-xs font-bold uppercase tracking-wider hover:bg-cyan/90 disabled:opacity-40 transition-colors"
          >
            <UploadCloud size={13} /> {publishing ? 'Publishing…' : 'Publish'}
          </button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr] items-start">
        {/* Controls Column */}
        <div className="space-y-6">
          {/* Enable + Preset + Mobile Mode */}
          <section className="bg-charcoal border border-border rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="font-display text-sm font-bold uppercase text-white">
                  3D Fly-Through Effect
                </h2>
                <p className="font-mono text-[11px] text-muted-foreground mt-0.5">
                  Turns sticky 3D scroll fly-through on or off globally.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.enabled}
                onClick={() => setConfig((c) => ({ ...c, enabled: !c.enabled }))}
                className={`px-4 py-1.5 rounded-full font-mono text-xs font-bold uppercase border transition-colors ${
                  config.enabled
                    ? 'border-cyan bg-cyan/20 text-cyan'
                    : 'border-border bg-background text-muted-foreground'
                }`}
              >
                {config.enabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>

            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-3">
                Preset
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {PRESET_OPTIONS.map((opt) => {
                  const selected = config.preset === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => applyPreset(opt.id)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selected
                          ? 'border-pink bg-pink/10 text-white'
                          : 'border-border bg-background/60 text-muted-foreground hover:text-white'
                      }`}
                    >
                      <span className="block font-display text-xs font-bold uppercase">
                        {opt.label}
                      </span>
                      <span className="block font-mono text-[10px] opacity-75 mt-1">
                        {opt.desc}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground mb-2">
                Mobile Mode (&lt;768px)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['full', 'light', 'off'] as Scroll3DMobileMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, mobileMode: mode }))}
                    className={`py-2 rounded-lg border font-mono text-xs uppercase tracking-wider transition-colors ${
                      config.mobileMode === mode
                        ? 'border-cyan bg-cyan/15 text-cyan'
                        : 'border-border bg-background text-muted-foreground hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Motion & Optics */}
          <section className="bg-charcoal border border-border rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-sm font-bold uppercase text-white border-b border-border pb-3">
              Optics, Timing &amp; Mouse Tilt
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <RangeField
                label="Intensity"
                value={config.intensity}
                min={0}
                max={100}
                unit="%"
                onChange={(intensity) => setConfig((c) => ({ ...c, intensity }))}
              />
              <RangeField
                label="Depth Distance"
                value={config.depth}
                min={200}
                max={1400}
                step={20}
                unit="px"
                onChange={(depth) => setConfig((c) => ({ ...c, depth }))}
              />
              <RangeField
                label="Perspective"
                value={config.perspective}
                min={600}
                max={2000}
                step={25}
                unit="px"
                onChange={(perspective) => setConfig((c) => ({ ...c, perspective }))}
              />
              <RangeField
                label="Scroll Length"
                value={config.scrollLengthVh}
                min={150}
                max={400}
                step={10}
                unit="vh"
                onChange={(scrollLengthVh) => setConfig((c) => ({ ...c, scrollLengthVh }))}
              />
              <RangeField
                label="Word Stagger"
                value={config.wordStagger}
                min={0}
                max={0.12}
                step={0.005}
                onChange={(wordStagger) => setConfig((c) => ({ ...c, wordStagger }))}
              />
              <RangeField
                label="Rotation Amount"
                value={config.rotationAmount}
                min={0}
                max={25}
                step={1}
                unit="°"
                onChange={(rotationAmount) => setConfig((c) => ({ ...c, rotationAmount }))}
              />
              <RangeField
                label="Fade Amount"
                value={config.fadeAmount}
                min={0}
                max={1}
                step={0.05}
                onChange={(fadeAmount) => setConfig((c) => ({ ...c, fadeAmount }))}
              />
              <RangeField
                label="Desktop Blur"
                value={config.blurAmount}
                min={0}
                max={14}
                step={1}
                unit="px"
                onChange={(blurAmount) => setConfig((c) => ({ ...c, blurAmount }))}
              />
            </div>

            <div className="pt-3 border-t border-border grid gap-4 sm:grid-cols-2 items-center">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Desktop Mouse Tilt
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.mouseTiltEnabled}
                  onClick={() =>
                    setConfig((c) => ({ ...c, mouseTiltEnabled: !c.mouseTiltEnabled }))
                  }
                  className={`px-3 py-1 rounded-full font-mono text-[11px] uppercase border ${
                    config.mouseTiltEnabled
                      ? 'border-cyan bg-cyan/20 text-cyan'
                      : 'border-border text-muted-foreground'
                  }`}
                >
                  {config.mouseTiltEnabled ? 'On' : 'Off'}
                </button>
              </div>
              <RangeField
                label="Tilt Strength"
                value={config.mouseTiltStrength}
                min={0}
                max={4}
                step={0.5}
                unit="°"
                onChange={(mouseTiltStrength) => setConfig((c) => ({ ...c, mouseTiltStrength }))}
              />
            </div>
          </section>

          {/* Smoothing / Spring */}
          <section className="bg-charcoal border border-border rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-sm font-bold uppercase text-white border-b border-border pb-3">
              Spring Smoothing &amp; Easing
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <RangeField
                label="Stiffness"
                value={config.spring.stiffness}
                min={40}
                max={300}
                step={10}
                onChange={(stiffness) =>
                  setConfig((c) => ({ ...c, spring: { ...c.spring, stiffness } }))
                }
              />
              <RangeField
                label="Damping"
                value={config.spring.damping}
                min={10}
                max={50}
                step={1}
                onChange={(damping) =>
                  setConfig((c) => ({ ...c, spring: { ...c.spring, damping } }))
                }
              />
              <RangeField
                label="Mass"
                value={config.spring.mass}
                min={0.1}
                max={1.5}
                step={0.05}
                onChange={(mass) =>
                  setConfig((c) => ({ ...c, spring: { ...c.spring, mass } }))
                }
              />
            </div>
          </section>

          {/* Per-Layer Controls */}
          <section className="bg-charcoal border border-border rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-sm font-bold uppercase text-white border-b border-border pb-3">
              Per-Layer Controls
            </h2>

            <div className="flex flex-wrap gap-2">
              {(Object.keys(LAYER_LABELS) as EditableLayerKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveLayerTab(key)}
                  className={`px-3 py-1.5 rounded-lg font-mono text-xs uppercase tracking-wider border transition-colors ${
                    activeLayerTab === key
                      ? 'border-pink bg-pink/15 text-pink'
                      : 'border-border bg-background text-muted-foreground hover:text-white'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>

            <p className="font-mono text-xs text-cyan uppercase tracking-wider">
              {LAYER_LABELS[activeLayerTab]}
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <RangeField
                label="Z Start"
                value={activeLayer.zStart}
                min={-400}
                max={300}
                step={10}
                unit="px"
                onChange={(zStart) => updateLayer(activeLayerTab, { zStart })}
              />
              <RangeField
                label="Z End"
                value={activeLayer.zEnd}
                min={0}
                max={1400}
                step={20}
                unit="px"
                onChange={(zEnd) => updateLayer(activeLayerTab, { zEnd })}
              />
              <RangeField
                label="Speed"
                value={activeLayer.speed}
                min={0.2}
                max={2}
                step={0.05}
                unit="x"
                onChange={(speed) => updateLayer(activeLayerTab, { speed })}
              />
              <RangeField
                label="Fade Start"
                value={activeLayer.fadeStart}
                min={0}
                max={0.8}
                step={0.02}
                onChange={(fadeStart) => updateLayer(activeLayerTab, { fadeStart })}
              />
              <RangeField
                label="Fade End"
                value={activeLayer.fadeEnd}
                min={0.3}
                max={1}
                step={0.02}
                onChange={(fadeEnd) => updateLayer(activeLayerTab, { fadeEnd })}
              />
              <RangeField
                label="Scale End"
                value={activeLayer.scaleEnd ?? 1}
                min={0.8}
                max={2.6}
                step={0.05}
                unit="x"
                onChange={(scaleEnd) => updateLayer(activeLayerTab, { scaleEnd })}
              />
            </div>
          </section>
        </div>

        {/* Sticky Live Preview Column */}
        <div className="lg:sticky lg:top-6 bg-charcoal border border-border rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                Live Scroll Simulator
              </p>
              <p className="font-mono text-xs text-cyan mt-0.5 tabular-nums">
                Progress {(previewProgress * 100).toFixed(0)}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAutoPlay((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border font-mono text-xs uppercase text-white hover:border-cyan hover:text-cyan transition-colors"
            >
              {autoPlay ? <Pause size={13} /> : <Play size={13} />}
              {autoPlay ? 'Pause' : 'Play'}
            </button>
          </div>

          <HeroScroll3DLivePreview
            config={config}
            progressValue={previewProgress}
            logoUrl={logoUrl}
          />

          <div className="space-y-3">
            <input
              type="range"
              aria-label="Simulate scroll progress"
              min={0}
              max={1}
              step={0.01}
              value={previewProgress}
              onChange={(e) => {
                setAutoPlay(false)
                setPreviewProgress(Number(e.target.value))
              }}
              className="w-full accent-pink cursor-pointer"
            />
            <div className="flex justify-between gap-2">
              {[0, 0.25, 0.5, 0.75, 1].map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => {
                    setAutoPlay(false)
                    setPreviewProgress(pt)
                  }}
                  className={`flex-1 py-1 rounded-md border font-mono text-[10px] transition-colors ${
                    Math.abs(previewProgress - pt) < 0.04
                      ? 'border-pink bg-pink/15 text-pink'
                      : 'border-border text-muted-foreground hover:text-white'
                  }`}
                >
                  {pt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
