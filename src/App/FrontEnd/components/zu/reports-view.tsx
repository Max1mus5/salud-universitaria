'use client'

import { useEffect, useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { FileDown, FileText, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { addDays, dayKey, formatDay, getMood } from '@/lib/zu-data'
import { apiRequest, downloadApiFile } from '@/lib/zu-api'
import { cn } from '@/lib/utils'
import { PageHeader } from './page-header'
import { useZu } from './zu-provider'

const MIN_RECORDS = 5
type MoodReport = {
  from_date: string
  to_date: string
  enough_data: boolean
  total_entries: number | null
  overall_average: number | null
  daily: { date: string; entries: number; average: number }[]
}

const chartConfig = {
  average: { label: 'Ánimo promedio', color: 'var(--chart-1)' },
} satisfies ChartConfig

const PRESETS = [
  { id: 'yesterday', label: 'Ayer', days: 1 },
  { id: '7', label: '7 días', days: 7 },
  { id: '30', label: '30 días', days: 30 },
  { id: '90', label: '90 días', days: 90 },
] as const

export function ReportsView() {
  const { today, accessToken } = useZu()
  const yesterday = dayKey(addDays(new Date(`${today}T00:00:00`), -1))
  const rangeStart = (days: number) => dayKey(addDays(new Date(`${today}T00:00:00`), -days))

  const [from, setFrom] = useState(() => rangeStart(30))
  const [to, setTo] = useState(yesterday)
  const [report, setReport] = useState<MoodReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const params = new URLSearchParams({ from_date: from, to_date: to })
    void apiRequest<MoodReport>(`/api/v1/reports/mood?${params}`, {}, accessToken ?? undefined)
      .then((result) => {
        if (active) setReport(result)
      })
      .catch((requestError) => {
        if (active) {
          setReport(null)
          setError(requestError instanceof Error ? requestError.message : 'No se pudo cargar el reporte.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [from, to])

  const enoughData = report?.enough_data === true
  const total = report?.total_entries ?? 0
  const average = report?.overall_average ?? 0
  const daily = useMemo(
    () => (report?.daily ?? []).map((item) => ({
      ...item,
      label: formatDay(item.date, { month: 'short', day: 'numeric' }),
    })),
    [report],
  )
  const activePreset = PRESETS.find((preset) => to === yesterday && from === (preset.days === 1 ? yesterday : rangeStart(preset.days)))

  async function exportReport(format: 'csv' | 'pdf') {
    setError('')
    const params = new URLSearchParams({ from_date: from, to_date: to })
    try {
      await downloadApiFile(
        `/api/v1/reports/mood.${format}?${params}`,
        `zu-reporte-animo_${from}_${to}.${format}`,
        accessToken ?? undefined
      )
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'No se pudo exportar el reporte.')
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Reportes"
        description="Información anónima y agregada sobre bienestar."
        actions={
          <>
            <Button variant="outline" className="h-11 gap-2 rounded-xl px-4" disabled={!enoughData || loading} onClick={() => exportReport('csv')}>
              <FileDown className="size-4" aria-hidden="true" />
              Exportar CSV
            </Button>
            <Button variant="outline" className="h-11 gap-2 rounded-xl px-4" disabled={!enoughData || loading} onClick={() => exportReport('pdf')}>
              <FileText className="size-4" aria-hidden="true" />
              Exportar PDF
            </Button>
          </>
        }
      />

      <div className="flex items-start gap-3 rounded-2xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>No se guardan nombres ni identificadores personales en los reportes. Los datos se muestran solo cuando hay al menos {MIN_RECORDS} registros.</p>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

      <section aria-labelledby="range-heading" className="flex flex-col gap-4 rounded-3xl border bg-card p-5 shadow-sm sm:p-6 print:hidden">
        <h2 id="range-heading" className="font-semibold">
          Rango de fechas
        </h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Rangos rápidos">
          {PRESETS.map((preset) => (
            <Button
              key={preset.id}
              variant={activePreset?.id === preset.id ? 'default' : 'outline'}
              aria-pressed={activePreset?.id === preset.id}
              className="h-11 rounded-xl px-4"
              onClick={() => {
                setFrom(preset.days === 1 ? yesterday : rangeStart(preset.days))
                setTo(yesterday)
              }}
            >
              {preset.label}
            </Button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="range-from">Desde</Label>
            <Input id="range-from" type="date" value={from} max={to} onChange={(event) => event.target.value && setFrom(event.target.value)} className="h-12 rounded-xl px-4 text-base" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="range-to">Hasta</Label>
            <Input id="range-to" type="date" value={to} min={from} max={today} onChange={(event) => event.target.value && setTo(event.target.value)} className="h-12 rounded-xl px-4 text-base" />
          </div>
        </div>
      </section>

      {loading ? (
        <p role="status" className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">Cargando reporte…</p>
      ) : enoughData ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Ánimo promedio" value={`${average.toFixed(1)} / 5`} hint={getMood(average).label} />
            <Stat label="Número de entradas" value={String(total)} hint={`${formatDay(from, { month: 'short', day: 'numeric' })} – ${formatDay(to, { month: 'short', day: 'numeric' })}`} />
            <Stat label="Días con entradas" value={String(daily.length)} hint="Agregado por día" className="col-span-full sm:col-span-1" />
          </div>

          <section aria-labelledby="trend-heading" className="flex flex-col gap-4 rounded-3xl border bg-card p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-1">
              <h2 id="trend-heading" className="text-lg font-semibold">
                Tendencia del ánimo
              </h2>
              <p className="text-sm text-muted-foreground">Promedio diario de todos los estudiantes · 1 = muy bajo, 5 = genial</p>
            </div>
            <ChartContainer config={chartConfig} className="aspect-auto h-64 w-full">
              <LineChart data={daily} margin={{ left: -24, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
                <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line dataKey="average" type="monotone" stroke="var(--color-average)" strokeWidth={2.5} dot={daily.length <= 14} />
              </LineChart>
            </ChartContainer>
          </section>
        </>
      ) : (
        <section role="status" className="flex flex-col items-center gap-3 rounded-3xl border border-dashed bg-card p-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
            <ShieldCheck className="size-6" aria-hidden="true" />
          </span>
          <p className="text-lg font-semibold">No hay suficientes datos para proteger el anonimato.</p>
          <p className="max-w-sm text-sm text-muted-foreground text-pretty">
            Este rango tiene menos de {MIN_RECORDS} registros. Intenta un rango de fechas más amplio.
          </p>
        </section>
      )}
    </div>
  )
}

function Stat({ label, value, hint, className }: { label: string; value: string; hint: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-1 rounded-3xl border bg-card p-5 shadow-sm', className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-3xl font-semibold tracking-tight">{value}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  )
}