import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react'

export type FormFieldType =
  | 'short_text'
  | 'paragraph'
  | 'email'
  | 'phone'
  | 'number'
  | 'date'
  | 'dropdown'
  | 'radio'
  | 'checkbox'

export interface EventFormFieldRow {
  id: string
  event_id: string
  label: string
  type: FormFieldType
  options: string[] | null
  required: boolean
  sort_order: number
  placeholder: string | null
}

const FIELD_TYPES: Array<{ value: FormFieldType; label: string }> = [
  { value: 'short_text', label: 'Short Text' },
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone (10-digit)' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'radio', label: 'Radio Choice' },
  { value: 'checkbox', label: 'Checkboxes' },
]

interface Props {
  eventId: string
  eventTitle: string
  onClose?: () => void
}

export default function EventFormBuilder({ eventId, eventTitle, onClose }: Props) {
  const [fields, setFields] = useState<EventFormFieldRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [newLabel, setNewLabel] = useState('')
  const [newType, setNewType] = useState<FormFieldType>('short_text')
  const [newPlaceholder, setNewPlaceholder] = useState('')
  const [newRequired, setNewRequired] = useState(true)
  const [newOptionsText, setNewOptionsText] = useState('')

  useEffect(() => {
    void fetchFields()
  }, [eventId])

  async function fetchFields() {
    setLoading(true)
    const { data, error } = await supabase
      .from('event_form_fields')
      .select('*')
      .eq('event_id', eventId)
      .order('sort_order', { ascending: true })

    if (error) {
      toast.error(`Failed to load form fields: ${error.message}`)
    } else {
      setFields((data as EventFormFieldRow[]) ?? [])
    }
    setLoading(false)
  }

  async function addField() {
    if (!newLabel.trim()) {
      toast.error('Field label is required.')
      return
    }
    const needsOptions = newType === 'dropdown' || newType === 'radio' || newType === 'checkbox'
    const parsedOptions = needsOptions
      ? newOptionsText
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean)
      : null

    if (needsOptions && (!parsedOptions || parsedOptions.length === 0)) {
      toast.error('Provide comma-separated options for this field type.')
      return
    }

    setSaving(true)
    const payload = {
      event_id: eventId,
      label: newLabel.trim(),
      type: newType,
      placeholder: newPlaceholder.trim() || null,
      required: newRequired,
      options: parsedOptions,
      sort_order: fields.length,
    }
    const { error } = await supabase.from('event_form_fields').insert(payload)
    setSaving(false)
    if (error) {
      toast.error(`Could not add field: ${error.message}`)
      return
    }
    setNewLabel('')
    setNewPlaceholder('')
    setNewOptionsText('')
    toast.success('Field added.')
    await fetchFields()
  }

  async function saveField(field: EventFormFieldRow) {
    setSaving(true)
    const { error } = await supabase
      .from('event_form_fields')
      .update({
        label: field.label.trim() || 'Untitled Field',
        type: field.type,
        placeholder: field.placeholder?.trim() || null,
        required: field.required,
        options: field.options,
      })
      .eq('id', field.id)
    setSaving(false)
    if (error) toast.error(`Save failed: ${error.message}`)
    else toast.success('Field updated.')
  }

  async function deleteField(fieldId: string) {
    const { error } = await supabase.from('event_form_fields').delete().eq('id', fieldId)
    if (error) {
      toast.error(`Delete failed: ${error.message}`)
      return
    }
    toast.success('Field removed.')
    await fetchFields()
  }

  async function moveField(index: number, dir: -1 | 1) {
    const target = index + dir
    if (target < 0 || target >= fields.length) return
    const next = [...fields]
    const [moved] = next.splice(index, 1)
    if (!moved) return
    next.splice(target, 0, moved)
    setFields(next)

    await Promise.all(
      next.map((f, i) =>
        supabase.from('event_form_fields').update({ sort_order: i }).eq('id', f.id),
      ),
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-cyan">
            Built-in Registration Form Builder
          </p>
          <h3 className="font-display text-lg font-bold text-white">{eventTitle}</h3>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-background"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Existing Fields */}
      {loading ? (
        <div className="py-10 flex justify-center text-muted-foreground">
          <Loader2 size={18} className="animate-spin" />
        </div>
      ) : fields.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-background/60 p-6 text-center font-mono text-xs text-muted-foreground">
          No fields yet. Add fields below so visitors can register directly inside GenZone.
        </div>
      ) : (
        <div className="space-y-3">
          {fields.map((f, idx) => {
            const hasOptions = f.type === 'dropdown' || f.type === 'radio' || f.type === 'checkbox'
            return (
              <div
                key={f.id}
                className="rounded-xl border border-border bg-background p-3.5 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    value={f.label}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((row) =>
                          row.id === f.id ? { ...row, label: e.target.value } : row,
                        ),
                      )
                    }
                    className="rounded-lg border border-border bg-sidebar px-3 py-1.5 font-mono text-xs text-white focus:border-cyan outline-none"
                    placeholder="Field label"
                  />
                  <select
                    value={f.type}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((row) =>
                          row.id === f.id ? { ...row, type: e.target.value as FormFieldType } : row,
                        ),
                      )
                    }
                    className="rounded-lg border border-border bg-sidebar px-3 py-1.5 font-mono text-xs text-white focus:border-cyan outline-none"
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    value={f.placeholder ?? ''}
                    onChange={(e) =>
                      setFields((prev) =>
                        prev.map((row) =>
                          row.id === f.id ? { ...row, placeholder: e.target.value } : row,
                        ),
                      )
                    }
                    className="rounded-lg border border-border bg-sidebar px-3 py-1.5 font-mono text-xs text-white focus:border-cyan outline-none"
                    placeholder="Placeholder (optional)"
                  />
                  {hasOptions && (
                    <input
                      value={(f.options ?? []).join(', ')}
                      onChange={(e) =>
                        setFields((prev) =>
                          prev.map((row) =>
                            row.id === f.id
                              ? {
                                  ...row,
                                  options: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                }
                              : row,
                          ),
                        )
                      }
                      className="rounded-lg border border-border bg-sidebar px-3 py-1.5 font-mono text-xs text-white focus:border-cyan outline-none"
                      placeholder="Options: Veg, Non-Veg"
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 font-mono text-xs text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={f.required}
                      onChange={(e) =>
                        setFields((prev) =>
                          prev.map((row) =>
                            row.id === f.id ? { ...row, required: e.target.checked } : row,
                          ),
                        )
                      }
                    />
                    Required field
                  </label>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void moveField(idx, -1)}
                      className="p-1.5 rounded border border-border text-muted-foreground hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === fields.length - 1}
                      onClick={() => void moveField(idx, 1)}
                      className="p-1.5 rounded border border-border text-muted-foreground hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveField(f)}
                      className="inline-flex items-center gap-1 rounded border border-cyan/40 bg-cyan/10 px-2.5 py-1 font-mono text-[10px] text-cyan hover:bg-cyan/20"
                    >
                      <Save size={11} /> Save
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteField(f.id)}
                      className="p-1.5 rounded border border-border text-muted-foreground hover:text-pink hover:border-pink/40"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add Field Form */}
      <div className="rounded-xl border border-cyan/30 bg-cyan/[0.04] p-4 space-y-3">
        <p className="font-mono text-[10px] uppercase tracking-wider text-cyan">Add New Field</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Label (e.g. Full Name, Registration No.)"
            className="rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
          />
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as FormFieldType)}
            className="rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
          >
            {FIELD_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            value={newPlaceholder}
            onChange={(e) => setNewPlaceholder(e.target.value)}
            placeholder="Placeholder text (optional)"
            className="rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
          />
          {(newType === 'dropdown' || newType === 'radio' || newType === 'checkbox') && (
            <input
              value={newOptionsText}
              onChange={(e) => setNewOptionsText(e.target.value)}
              placeholder="Comma-separated options (e.g. Track A, Track B)"
              className="rounded-lg border border-border bg-background px-3 py-2 font-mono text-xs text-white focus:border-cyan outline-none"
            />
          )}
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 font-mono text-xs text-white cursor-pointer">
            <input
              type="checkbox"
              checked={newRequired}
              onChange={(e) => setNewRequired(e.target.checked)}
            />
            Required
          </label>
          <button
            type="button"
            disabled={saving}
            onClick={() => void addField()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan/15 border border-cyan/50 px-3.5 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 disabled:opacity-50"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            Add Field
          </button>
        </div>
      </div>
    </div>
  )
}
