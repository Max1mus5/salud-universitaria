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
        if (active) setError(requestError instanceof Error ? requestError.message : 'No se pudo cargar el horario.')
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
      setStatus('Profesional agregado.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo agregar el profesional.')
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
      setStatus('Disponibilidad agregada.')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo agregar la disponibilidad.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Horarios" description="Gestiona profesionales de consejería y disponibilidad." />
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {status ? <p role="status" className="rounded-2xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">{status}</p> : null}

      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
        <h2 className="font-semibold">Profesionales</h2>
        <form onSubmit={addProfessional} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-2">
            <Label htmlFor="professional-name">Nombre visible</Label>
            <Input id="professional-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={160} required />
          </div>
          <Button type="submit" disabled={saving || !name.trim()} className="h-11 gap-2">
            <UserRoundPlus className="size-4" aria-hidden="true" /> Agregar profesional
          </Button>
        </form>
        {professionals.length ? (
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {professionals.map((professional) => <li key={professional.id}>{professional.display_name}</li>)}
          </ul>
        ) : <p className="text-sm text-muted-foreground">No hay profesionales configurados.</p>}
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
        <h2 className="font-semibold">Agregar disponibilidad</h2>
        <form onSubmit={addSlot} className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="slot-professional">Profesional</Label>
            <select id="slot-professional" value={professionalId} onChange={(event) => setProfessionalId(event.target.value)} required disabled={!professionals.length} className="h-12 rounded-xl border bg-background px-3 text-base">
              {professionals.map((professional) => <option key={professional.id} value={professional.id}>{professional.display_name}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="slot-start">Fecha y hora (Colombia)</Label>
            <Input id="slot-start" type="datetime-local" value={startsAt} min={`${today}T00:00`} onChange={(event) => setStartsAt(event.target.value)} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="slot-mode">Modalidad de sesión</Label>
            <select id="slot-mode" value={mode} onChange={(event) => setMode(event.target.value as typeof mode)} className="h-12 rounded-xl border bg-background px-3 text-base">
              <option value="in_person">Presencial</option>
              <option value="online">En línea</option>
            </select>
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={saving || !professionalId} className="h-12 gap-2">
              <CalendarPlus className="size-4" aria-hidden="true" /> Agregar horario
            </Button>
          </div>
        </form>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">Próxima disponibilidad</h2>
        {loading ? <p role="status" className="text-sm text-muted-foreground">Cargando horario…</p> : slots.length ? (
          <ul className="flex flex-col gap-2">
            {slots.map((slot) => (
              <li key={slot.id} className="flex items-center justify-between gap-4 rounded-xl border bg-card px-4 py-3">
                <span className="flex flex-col gap-1">
                  <span className="font-medium">{formatDay(slot.date, { weekday: 'long', month: 'short', day: 'numeric' })} · {slot.time.slice(0, 5)}</span>
                  <span className="text-sm text-muted-foreground">{slot.counselor} · {slot.mode === 'In person' ? 'Presencial' : 'En línea'}</span>
                </span>
                <span className="text-sm text-muted-foreground">{slot.taken_by_others ? 'Reservado' : 'Disponible'}</span>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">No hay disponibilidad configurada próximamente.</p>}
      </section>
    </div>
  )
}