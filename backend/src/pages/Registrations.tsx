import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'
import ConfirmDialog from '@/components/ConfirmDialog'
import EventFormBuilder, { type EventFormFieldRow } from '@/components/EventFormBuilder'
import {
  ClipboardList,
  Download,
  FileSpreadsheet,
  Loader2,
  Search,
  Settings2,
  Trash2,
  Users,
} from 'lucide-react'

interface EventSummary {
  id: string
  title: string
  event_date: string | null
  max_seats: number | null
  registration_open: boolean
  form_mode: string
}

interface RegistrationRow {
  id: string
  event_id: string
  answers: Record<string, unknown>
  respondent_email: string | null
  created_at: string
}

function escapeCsvCell(value: unknown): string {
  const s = Array.isArray(value) ? value.join('; ') : String(value ?? '')
  return `"${s.replace(/"/g, '""')}"`
}

export default function Registrations() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [events, setEvents] = useState<EventSummary[]>([])
  const [selectedEventId, setSelectedEventId] = useState<string>(searchParams.get('event') ?? '')
  const [fields, setFields] = useState<EventFormFieldRow[]>([])
  const [rows, setRows] = useState<RegistrationRow[]>([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [loadingRows, setLoadingRows] = useState(false)
  const [query, setQuery] = useState('')
  const [showBuilder, setShowBuilder] = useState(searchParams.get('builder') === '1')
  const [deleteTarget, setDeleteTarget] = useState<RegistrationRow | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    void loadEvents()
  }, [])

  useEffect(() => {
    if (!selectedEventId) {
      setFields([])
      setRows([])
      return
    }
    void loadEventDetails(selectedEventId)
  }, [selectedEventId])

  async function loadEvents() {
    setLoadingEvents(true)
    const { data, error } = await supabase
      .from('events')
      .select('id, title, event_date, max_seats, registration_open, form_mode')
      .order('created_at', { ascending: false })

    if (error) {
      toast.error(`Failed to load events: ${error.message}`)
    } else {
      const list = (data as EventSummary[]) ?? []
      setEvents(list)
      if (!selectedEventId && list.length > 0) {
        const firstBuiltin = list.find((e) => e.form_mode === 'builtin') ?? list[0]!
        setSelectedEventId(firstBuiltin.id)
      }
    }
    setLoadingEvents(false)
  }

  async function loadEventDetails(eventId: string) {
    setLoadingRows(true)
    const [fRes, rRes] = await Promise.all([
      supabase
        .from('event_form_fields')
        .select('*')
        .eq('event_id', eventId)
        .order('sort_order', { ascending: true }),
      supabase
        .from('event_registrations')
        .select('*')
        .eq('event_id', eventId)
        .order('created_at', { ascending: false }),
    ])

    if (fRes.error) toast.error(fRes.error.message)
    if (rRes.error) toast.error(rRes.error.message)

    setFields((fRes.data as EventFormFieldRow[]) ?? [])
    setRows((rRes.data as RegistrationRow[]) ?? [])
    setLoadingRows(false)
  }

  const activeEvent = useMemo(
    () => events.find((e) => e.id === selectedEventId) ?? null,
    [events, selectedEventId],
  )

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((row) => {
      if ((row.respondent_email ?? '').toLowerCase().includes(q)) return true
      return JSON.stringify(row.answers ?? {}).toLowerCase().includes(q)
    })
  }, [rows, query])

  function exportCsv() {
    if (!activeEvent || rows.length === 0) return
    const headers = [
      'Submitted At',
      'Email',
      ...fields.map((f) => f.label),
    ]
    const csvRows = [headers.map(escapeCsvCell).join(',')]
    for (const r of filteredRows) {
      const cells = [
        new Date(r.created_at).toISOString(),
        r.respondent_email ?? '',
        ...fields.map((f) => r.answers?.[f.id] ?? ''),
      ]
      csvRows.push(cells.map(escapeCsvCell).join(','))
    }
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${activeEvent.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-registrations.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    const { error } = await supabase
      .from('event_registrations')
      .delete()
      .eq('id', deleteTarget.id)
    setDeleting(false)
    if (error) {
      toast.error(`Delete failed: ${error.message}`)
      return
    }
    toast.success('Registration deleted.')
    setDeleteTarget(null)
    if (selectedEventId) void loadEventDetails(selectedEventId)
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.22em] text-cyan">
            <ClipboardList size={14} />
            Event Registrations
          </div>
          <h1 className="font-display text-3xl font-black text-white mt-1">
            Registrations &amp; Form Builder
          </h1>
          <p className="font-mono text-xs text-muted-foreground mt-1">
            Inspect attendees, manage seat capacity, customize built-in forms, and export CSV lists.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activeEvent && (
            <button
              type="button"
              onClick={() => setShowBuilder((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 font-mono text-xs transition-all ${
                showBuilder
                  ? 'border-pink/50 bg-pink/15 text-pink'
                  : 'border-border bg-charcoal text-white hover:border-cyan/50'
              }`}
            >
              <Settings2 size={14} />
              {showBuilder ? 'Hide Form Builder' : 'Edit Form Fields'}
            </button>
          )}
          <button
            type="button"
            disabled={filteredRows.length === 0}
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-cyan/50 bg-cyan/15 px-4 py-2 font-mono text-xs text-cyan hover:bg-cyan/25 disabled:opacity-40"
          >
            <Download size={14} />
            Export CSV ({filteredRows.length})
          </button>
        </div>
      </div>

      {/* Event selector + Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-stretch">
        <div className="lg:col-span-2 rounded-2xl border border-border bg-charcoal p-4 space-y-2">
          <label className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground block">
            Select Event
          </label>
          {loadingEvents ? (
            <div className="py-2 font-mono text-xs text-muted-foreground">Loading events…</div>
          ) : (
            <select
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value)
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev)
                  if (e.target.value) next.set('event', e.target.value)
                  return next
                })
              }}
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 font-mono text-xs text-white focus:border-cyan outline-none"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.form_mode === 'builtin' ? 'Built-in' : ev.form_mode})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-charcoal p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan/10 border border-cyan/30 flex items-center justify-center text-cyan">
            <Users size={18} />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Total Entries
            </p>
            <p className="font-display text-2xl font-black text-white">
              {rows.length}
              {activeEvent?.max_seats ? (
                <span className="font-mono text-xs font-normal text-muted-foreground ml-1.5">
                  / {activeEvent.max_seats} seats
                </span>
              ) : null}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-charcoal p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-pink/10 border border-pink/30 flex items-center justify-center text-pink">
            <FileSpreadsheet size={18} />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Form Fields
            </p>
            <p className="font-display text-2xl font-black text-white">{fields.length}</p>
          </div>
        </div>
      </div>

      {/* Inline Form Builder Drawer */}
      {showBuilder && activeEvent && (
        <div className="rounded-2xl border border-border bg-charcoal p-5">
          <EventFormBuilder
            eventId={activeEvent.id}
            eventTitle={activeEvent.title}
            onClose={() => {
              setShowBuilder(false)
              void loadEventDetails(activeEvent.id)
            }}
          />
        </div>
      )}

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search
          size={15}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search email or answer text…"
          className="w-full rounded-xl border border-border bg-charcoal pl-9 pr-4 py-2.5 font-mono text-xs text-white focus:border-cyan outline-none"
        />
      </div>

      {/* Registrations Table */}
      <div className="rounded-2xl border border-border bg-charcoal overflow-hidden">
        {loadingRows ? (
          <div className="py-16 flex items-center justify-center gap-2 font-mono text-xs text-muted-foreground">
            <Loader2 size={16} className="animate-spin" /> Loading submissions…
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="py-16 text-center font-mono text-xs text-muted-foreground">
            {rows.length === 0
              ? 'No registrations submitted for this event yet.'
              : 'No submissions match your search filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-background/40">
                  <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-widest text-muted-foreground whitespace-nowrap">
                    Submitted
                  </th>
                  <th className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-widest text-muted-foreground whitespace-nowrap">
                    Email
                  </th>
                  {fields.map((f) => (
                    <th
                      key={f.id}
                      className="px-4 py-3 text-left font-mono text-[10px] uppercase tracking-widest text-muted-foreground whitespace-nowrap"
                    >
                      {f.label}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-border/50 last:border-0 hover:bg-background/30"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground whitespace-nowrap">
                      {formatDistanceToNow(new Date(row.created_at), { addSuffix: true })}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-cyan whitespace-nowrap">
                      {row.respondent_email ?? '—'}
                    </td>
                    {fields.map((f) => {
                      const val = row.answers?.[f.id]
                      const display = Array.isArray(val) ? val.join(', ') : String(val ?? '—')
                      return (
                        <td
                          key={f.id}
                          className="px-4 py-3 font-sans text-xs text-white/90 max-w-[240px] truncate"
                          title={display}
                        >
                          {display || '—'}
                        </td>
                      )
                    })}
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(row)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-pink hover:bg-pink/10 transition-all"
                        title="Delete submission"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Registration?"
        description="This permanently removes this attendee registration."
        confirmLabel="Delete Registration"
      />
    </div>
  )
}
