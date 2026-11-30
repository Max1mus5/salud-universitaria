'use client'

import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { MOODS, formatDay, getMood } from '@/lib/zu-data'
import { cn } from '@/lib/utils'
import { PageHeader } from './page-header'
import { useZu } from './zu-provider'

const chartConfig = {
  mood: { label: 'Ánimo', color: 'var(--chart-1)' },
} satisfies ChartConfig

export function MoodView() {
  const { today, moodEntries } = useZu()
  const { logMood } = useZu()
  const todayEntry = moodEntries.find((entry) => entry.date === today)
  const history = useMemo(() => [...moodEntries].sort((a, b) => b.date.localeCompare(a.date)), [moodEntries])
  const chartData = useMemo(
    () =>
      [...history]
        .slice(0, 14)
        .reverse()
        .map((entry) => ({ day: formatDay(entry.date, { month: 'short', day: 'numeric' }), mood: entry.mood })),
    [history],
  )

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Ánimo" description="Un registro diario rápido, solo para ti." />

      {todayEntry ? <LoggedToday mood={todayEntry.mood} note={todayEntry.note} /> : <MoodForm />}

      <section aria-labelledby="mood-trend" className="flex flex-col gap-4 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-1">
          <h2 id="mood-trend" className="text-lg font-semibold">
            Tu tendencia reciente
          </h2>
          <p className="text-sm text-muted-foreground">Últimas {chartData.length} entradas · 1 = muy bajo, 5 = genial</p>
        </div>
        <ChartContainer config={chartConfig} className="aspect-auto h-48 w-full">
          <LineChart data={chartData} margin={{ left: -24, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} minTickGap={16} />
            <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Line dataKey="mood" type="monotone" stroke="var(--color-mood)" strokeWidth={2.5} dot={{ r: 4, fill: 'var(--color-mood)' }} />
          </LineChart>
        </ChartContainer>
      </section>

      <section aria-labelledby="mood-history" className="flex flex-col gap-3">
        <h2 id="mood-history" className="text-lg font-semibold">
          Historial
        </h2>
        {history.length ? <ul className="flex flex-col gap-2">
          {history.map((entry) => {
            const mood = getMood(entry.mood)
            return (
              <li key={entry.date} className="flex items-start gap-4 rounded-2xl border bg-card p-4">
                <span className="text-2xl leading-none" role="img" aria-label={mood.label}>
                  {mood.emoji}
                </span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="font-medium">
                    {entry.date === today ? 'Hoy' : formatDay(entry.date)}
                    <span className="font-normal text-muted-foreground"> · {mood.label}</span>
                  </p>
                  {entry.note ? <p className="text-sm text-muted-foreground text-pretty">{entry.note}</p> : null}
                </div>
              </li>
            )
          })}
        </ul> : <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">No hay registros de ánimo aún.</p>}
      </section>
    </div>
  )
}

function LoggedToday({ mood, note }: { mood: number; note?: string }) {
  const option = getMood(mood)
  return (
    <section aria-label="Registro de hoy" className="flex items-center gap-4 rounded-3xl bg-secondary p-6 text-secondary-foreground">
      <span className="text-4xl leading-none" role="img" aria-label={option.label}>
        {option.emoji}
      </span>
      <div className="flex flex-col gap-1">
        <p className="font-semibold">Ya hiciste tu registro hoy — ¡gracias!</p>
        <p className="text-sm text-pretty">
          Te sentiste <strong className="font-medium">{option.label.toLowerCase()}</strong>
          {note ? ` y anotaste: “${note}”` : ''}. Vuelve mañana para tu próximo registro.
        </p>
      </div>
    </section>
  )
}

function MoodForm() {
  const { logMood } = useZu()
  const [mood, setMood] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        if (mood === null || submitting) return
        setError('')
        setSubmitting(true)
        try {
          await logMood({ mood, note: note.trim() || undefined })
        } catch (requestError) {
          setError(requestError instanceof Error ? requestError.message : 'No se pudo guardar el registro de ánimo.')
        } finally {
          setSubmitting(false)
        }
      }}
      className="flex flex-col gap-6 rounded-3xl border bg-card p-5 shadow-sm sm:p-6"
    >
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-4 text-lg font-semibold">¿Cómo te sientes hoy?</legend>
        <div role="radiogroup" aria-label="Ánimo de hoy" className="grid grid-cols-5 gap-2">
          {MOODS.map((option) => {
            const selected = mood === option.value
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={option.label}
                onClick={() => setMood(option.value)}
                className={cn(
                  'flex min-h-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 transition-all focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                  selected ? 'border-primary bg-secondary' : 'border-transparent bg-muted hover:bg-accent',
                )}
              >
                <span className="text-3xl leading-none sm:text-4xl" aria-hidden="true">
                  {option.emoji}
                </span>
                <span className="hidden text-xs font-medium sm:block">{option.label}</span>
              </button>
            )
          })}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor="mood-note">
          Nota <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Textarea
          id="mood-note"
          value={note}
          maxLength={280}
          onChange={(event) => setNote(event.target.value)}
          placeholder="¿Algo que quieras recordar sobre hoy?"
          className="min-h-24 rounded-xl px-4 py-3 text-base"
        />
        <p className="text-right text-xs text-muted-foreground">{note.length}/280</p>
      </div>

      <Button type="submit" disabled={mood === null} className="h-12 rounded-xl text-base">
        {submitting ? 'Guardando…' : 'Guardar ánimo de hoy'}
      </Button>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </form>
  )
}