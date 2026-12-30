import { supabase } from '@/lib/supabase'

export interface SiteConfigLoadResult<T> {
  value: T
  hasDraft: boolean
  updatedAt: string | null
  missingTable: boolean
}

function deepMergeRecord<T>(defaults: T, incoming: unknown): T {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return structuredClone(defaults)
  }
  const base = structuredClone(defaults) as Record<string, unknown>
  const src = incoming as Record<string, unknown>
  for (const [k, v] of Object.entries(src)) {
    if (v === undefined || v === null) continue
    const prev = base[k]
    if (
      prev &&
      typeof prev === 'object' &&
      !Array.isArray(prev) &&
      typeof v === 'object' &&
      !Array.isArray(v)
    ) {
      base[k] = deepMergeRecord(prev, v)
    } else {
      base[k] = v
    }
  }
  return base as T
}

export async function loadSiteConfigEntry<T>(
  key: string,
  defaults: T,
): Promise<SiteConfigLoadResult<T>> {
  const { data, error } = await supabase
    .from('site_config')
    .select('status, value, updated_at')
    .eq('key', key)

  if (error) {
    return {
      value: structuredClone(defaults),
      hasDraft: false,
      updatedAt: null,
      missingTable: error.message.toLowerCase().includes('does not exist'),
    }
  }

  const draft = (data ?? []).find((r) => r.status === 'draft')
  const pub = (data ?? []).find((r) => r.status === 'published')
  const row = draft ?? pub

  return {
    value: row?.value ? deepMergeRecord(defaults, row.value) : structuredClone(defaults),
    hasDraft: Boolean(draft),
    updatedAt: row?.updated_at ?? null,
    missingTable: false,
  }
}

export async function saveSiteConfigDraft<T>(key: string, value: T) {
  const { error } = await supabase.from('site_config').upsert(
    [
      {
        key,
        status: 'draft',
        value,
        updated_at: new Date().toISOString(),
      },
    ],
    { onConflict: 'key,status' },
  )
  if (error) throw new Error(error.message)
}

export async function publishSiteConfig<T>(key: string, value: T) {
  const now = new Date().toISOString()
  const { error } = await supabase.from('site_config').upsert(
    [
      { key, status: 'draft', value, updated_at: now },
      { key, status: 'published', value, updated_at: now },
    ],
    { onConflict: 'key,status' },
  )
  if (error) throw new Error(error.message)
}
