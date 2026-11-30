'use client'

import { useMemo, useState } from 'react'
import { CalendarCheck, Clock, MapPin, Video } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatDay, type Slot } from '@/lib/zu-data'
import { cn } from '@/lib/utils'
import { PageHeader } from './page-header'
import { useZu } from './zu-provider'

type Pending = { type: 'book' | 'cancel'; slot: Slot } | null

function describe(slot: Slot) {
  return `${formatDay(slot.date, { weekday: 'long', month: 'long', day: 'numeric' })} a las ${slot.time} con ${slot.counselor}`
}

export function AppointmentsView() {
  const { slots, myBookings, bookSlot, cancelBooking, moveBooking } = useZu()
  const [pending, setPending] = useState<Pending>(null)
  const [modifying, setModifying] = useState<Slot | null>(null)
  const [newSlotId, setNewSlotId] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const isTaken = (slot: Slot) => slot.takenByOthers || myBookings.includes(slot.id)
  const mine = useMemo(
    () => slots.filter((slot) => myBookings.includes(slot.id)).sort((a, b) => a.id.localeCompare(b.id)),
    [slots, myBookings],
  )
  const byDate = useMemo(() => {
    const groups = new Map<string, Slot[]>()
    for (const slot of slots) groups.set(slot.date, [...(groups.get(slot.date) ?? []), slot])
    return [...groups.entries()]
  }, [slots])

  async function confirmPending() {
    if (!pending || saving) return
    setError('')
    setSaving(true)
    try {
      if (pending.type === 'book') {
        await bookSlot(pending.slot.id)
        setStatus(`Reservado: ${describe(pending.slot)}.`)
      } else {
        await cancelBooking(pending.slot.id)
        setStatus('Tu cita fue cancelada.')
      }
      setPending(null)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo actualizar la cita.')
    } finally {
      setSaving(false)
    }
  }

  async function confirmModify() {
    const target = slots.find((slot) => slot.id === newSlotId)
    if (!modifying || !target || saving) return
    setError('')
    setSaving(true)
    try {
      await moveBooking(modifying.id, target.id)
      setStatus(`Cambiado a ${describe(target)}.`)
      setModifying(null)
      setNewSlotId(null)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo reprogramar la cita.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Citas" description="Reserva una sesión confidencial con un consejero de ZU." />

      <p role="status" aria-live="polite" className={cn('rounded-2xl bg-secondary px-4 py-3 text-sm text-secondary-foreground', !status && 'sr-only')}>
        {status}
      </p>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      <section aria-labelledby="my-appointments" className="flex flex-col gap-3">
        <h2 id="my-appointments" className="text-lg font-semibold">
          Mis citas
        </h2>
        {mine.length === 0 ? (
          <div className="rounded-3xl border border-dashed bg-card p-6 text-center text-muted-foreground">
            No tienes citas próximas.
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {mine.map((slot) => (
              <li key={slot.id} className="flex flex-col gap-4 rounded-3xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                    <CalendarCheck className="size-5" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-1">
                    <p className="font-medium">{formatDay(slot.date, { weekday: 'long', month: 'short', day: 'numeric' })}</p>
                    <p className="text-sm text-muted-foreground">
                      {slot.time} · {slot.counselor} · {slot.mode === 'Online' ? 'En línea' : 'Presencial'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <Button
                    variant="outline"
                    className="h-11 rounded-xl px-5"
                    onClick={() => {
                      setModifying(slot)
                      setNewSlotId(null)
                    }}
                  >
                    Modificar
                  </Button>
                  <Button
                    variant="outline"
                    className="h-11 rounded-xl px-5 text-destructive hover:bg-destructive/5 hover:text-destructive"
                    onClick={() => setPending({ type: 'cancel', slot })}
                  >
                    Cancelar
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="available-slots" className="flex flex-col gap-4">
        <h2 id="available-slots" className="text-lg font-semibold">
          Horarios disponibles
        </h2>
        {byDate.map(([date, daySlots]) => (
          <div key={date} className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">{formatDay(date, { weekday: 'long', month: 'long', day: 'numeric' })}</h3>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {daySlots.map((slot) => (
                <SlotCard key={slot.id} slot={slot} taken={isTaken(slot)} mine={myBookings.includes(slot.id)} onBook={() => setPending({ type: 'book', slot })} />
              ))}
            </ul>
          </div>
        ))}
      </section>

      <AlertDialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pending?.type === 'cancel' ? '¿Cancelar esta cita?' : '¿Reservar esta cita?'}</AlertDialogTitle>
            <AlertDialogDescription>
              {pending ? describe(pending.slot) : ''}
              {pending?.type === 'cancel' ? '. El horario quedará disponible para otros estudiantes.' : '.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11">{pending?.type === 'cancel' ? 'Mantenerla' : 'Volver'}</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving}
              className="h-11"
              variant={pending?.type === 'cancel' ? 'destructive' : 'default'}
              onClick={confirmPending}
            >
              {saving ? 'Guardando…' : pending?.type === 'cancel' ? 'Sí, cancelar' : 'Confirmar reserva'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={modifying !== null} onOpenChange={(open) => !open && setModifying(null)}>
        <DialogContent className="max-h-[85dvh] gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogHeader className="border-b p-6">
            <DialogTitle className="text-xl">Modificar cita</DialogTitle>
            <DialogDescription>{modifying ? `Actualmente: ${describe(modifying)}. Elige un nuevo horario.` : ''}</DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label="Nuevo horario" className="flex flex-col gap-2 overflow-y-auto p-4">
            {slots
              .filter((slot) => !isTaken(slot))
              .map((slot) => {
                const selected = newSlotId === slot.id
                return (
                  <button
                    key={slot.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setNewSlotId(slot.id)}
                    className={cn(
                      'flex min-h-12 items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                      selected ? 'border-primary bg-secondary' : 'bg-card hover:bg-muted',
                    )}
                  >
                    <span className="font-medium">
                      {formatDay(slot.date)} · {slot.time}
                    </span>
                    <span className="text-muted-foreground">{slot.counselor}</span>
                  </button>
                )
              })}
          </div>
          <DialogFooter className="m-0 border-t p-4">
            <Button variant="outline" className="h-11" onClick={() => setModifying(null)}>
              Mantener horario actual
            </Button>
            <Button className="h-11" disabled={!newSlotId || saving} onClick={confirmModify}>
              {saving ? 'Guardando…' : 'Confirmar cambio'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SlotCard({ slot, taken, mine, onBook }: { slot: Slot; taken: boolean; mine: boolean; onBook: () => void }) {
  const modeLabel = slot.mode === 'Online' ? 'En línea' : 'Presencial'
  const ModeIcon = slot.mode === 'Online' ? Video : MapPin
  return (
    <li
      className={cn(
        'flex items-center justify-between gap-3 rounded-2xl border p-4',
        taken ? 'bg-muted/60 text-muted-foreground' : 'bg-card shadow-sm',
      )}
    >
      <div className="flex flex-col gap-1">
        <p className="flex items-center gap-2 font-medium text-foreground">
          <Clock className="size-4 text-primary" aria-hidden="true" />
          {slot.time}
        </p>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ModeIcon className="size-3.5" aria-hidden="true" />
          {slot.counselor} · {modeLabel}
        </p>
      </div>
      {taken ? (
        <Button disabled variant="secondary" className="h-11 rounded-xl px-4">
          {mine ? 'Tu reserva' : 'Reservado'}
        </Button>
      ) : (
        <Button className="h-11 rounded-xl px-5" onClick={onBook} aria-label={`Reservar ${slot.time} con ${slot.counselor}`}>
          Reservar
        </Button>
      )}
    </li>
  )
}