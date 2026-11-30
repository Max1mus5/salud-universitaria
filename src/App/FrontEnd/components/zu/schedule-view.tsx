'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { CalendarPlus, UserRoundPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { apiRequest } from '@/lib/zu-api'
import { addDays, dayKey, formatDay } from '@/lib/zu-data'
import { PageHeader } from './page-header'
import { useZu } from './zu-provider'

type Professional = { id: string; display_name: string; active: boolean }
type Slot = {
  id: string
  date: string
  time: string
  counselor: string
  mode: 'In person' | 'Online'
  taken_by_others: boolean
}

export function ScheduleView() {
  const { accessToken } = useZu()
  const today = dayKey(new Date())
  const through = dayKey(addDays(new Date(`${today}T00:00:00`), 30))
  const [professionals, setProfessionals] = useState<Professional[]>([])
  const [slots, setSlots] = useState<Slot[]>([])
  const [name, setName] = useState('')
  const [professionalId, setProfessionalId] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [mode, setMode] = useState<'in_person' | 'online'>('in_person')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ from_date: today, to_date: through })
    void Promise.all([
      apiRequest<Professional[]>('/api/v1/appointments/professionals', {}, accessToken ?? undefined),
      apiRequest<Slot[]>(`/api/v1/appointments/slots?${params}`, {}, accessToken ?? undefined),
    ])
      .then(([loadedProfessionals, loadedSlots]) => {
        if (!active) return
        setProfessionals(loadedProfessionals)
        setSlots(loadedSlots)
        setProfessionalId(loadedProfessionals[0]?.id ?? '')
      })
      .catch((requestError) => {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load schedule.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [today, through])

  async function addProfessional(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !name.trim()) return
    setSaving(true)
    setError('')
    setStatus('')
    try {
      const created = await apiRequest<Professional>('/api/v1/appointments/professionals', {
        method: 'POST',
        body: JSON.stringify({ display_name: name }),
      }, accessToken ?? undefined)
      setProfessionals((current) => [...current, created])
      setProfessionalId(created.id)
      setName('')
      setStatus('Professional added.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to add professional.')
    } finally {
      setSaving(false)
    }
  }

  async function addSlot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !professionalId || !startsAt) return
    setSaving(true)
    setError('')
    setStatus('')
    try {
      const created = await apiRequest<Slot>('/api/v1/appointments/slots', {
        method: 'POST',
        body: JSON.stringify({
          professional_id: professionalId,
          starts_at: new Date(`${startsAt}:00-05:00`).toISOString(),
          duration_minutes: 50,
          mode,
        }),
      }, accessToken ?? undefined)
      setSlots((current) => [...current, created].sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`)))
      setStartsAt('')
      setStatus('Availability added.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to add availability.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Schedule" description="Manage counseling professionals and availability." />
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {status ? <p role="status" className="rounded-2xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">{status}</p> : null}

      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
        <h2 className="font-semibold">Professionals</h2>
        <form onSubmit={addProfessional} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-2">
            <Label htmlFor="professional-name">Display name</Label>
            <Input id="professional-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={160} required />
          </div>
          <Button type="submit" disabled={saving || !name.trim()} className="h-11 gap-2">
            <UserRoundPlus className="size-4" aria-hidden="true" /> Add professional
          </Button>
        </form>
        {professionals.length ? (
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {professionals.map((professional) => <li key={professional.id}>{professional.display_name}</li>)}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No professionals configured.</p>}
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
        <h2 className="font-semibold">Add availability</h2>
        <form onSubmit={addSlot} className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="slot-professional">Professional</Label>
            <select id="slot-professional" value={professionalId} onChange={(event) => setProfessionalId(event.target.value)} required disabled={!professionals.length} className="h-12 rounded-xl border bg-background px-3 text-base">
              {professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.display_name}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="slot-start">Date and time (Colombia)</Label>
            <Input id="slot-start" type="datetime-local" value={startsAt} min={`${today}T00:00`} onChange={(event) => setStartsAt(event.target.value)} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="slot-mode">Session mode</Label>
            <select id="slot-mode" value={mode} onChange={(event) => setMode(event.target.value as typeof mode)} className="h-12 rounded-xl border bg-background px-3 text-base">
              <option value="in_person">In person</option>
              <option value="online">Online</option>
            </select>
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={saving || !professionalId} className="h-12 gap-2">
              <CalendarPlus className="size-4" aria-hidden="true" /> Add time slot
            </Button>
          </div>
        </form>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Upcoming availability</h2>
        {loading ? <p role="status" className="text-sm text-muted-foreground">Loading schedule…</p> : slots.length ? (
          <ul className="flex flex-col gap-2">
            {slots.map((slot) => (
              <li key={slot.id} className="flex items-center justify-between gap-4 rounded-xl border bg-card px-4 py-3">
                <span className="flex flex-col gap-1">
                  <span className="font-medium">{formatDay(slot.date, { weekday: 'long', month: 'short', day: 'numeric' })} · {slot.time.slice(0, 5)}</span>
                  <span className="text-sm text-muted-foreground">{slot.counselor} · {slot.mode}</span>
                </span>
                <span className="text-sm text-muted-foreground">{slot.taken_by_others ? 'Booked' : 'Available'}</span>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">No upcoming availability configured.</p>}
      </section>
    </div>
  )
}
