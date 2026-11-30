'use client'

import { User, Stethoscope, ChevronDown, Smile } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { PageHeader } from './page-header'
import { useZu } from './zu-provider'
import { apiRequest } from '@/lib/zu-api'
import { useEffect, useState } from 'react'
import { getMood, formatDay } from '@/lib/zu-data'

type Student = { id: string; full_name: string; email: string }
type MoodRecord = { recorded_on: string; score: number; note: string | null }
type Appointment = {
  id: string
  slot_id: string
  date: string
  time: string
  counselor: string
  mode: 'In person' | 'Online'
  status: 'booked' | 'cancelled'
  created_at: string
  student: Student
}

export function StudentsView() {
  const { accessToken } = useZu()
  const [students, setStudents] = useState<Student[]>([])
  const [studentMoods, setStudentMoods] = useState<Record<string, MoodRecord[]>>({})
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    void apiRequest<Student[]>('/api/v1/appointments/students', {}, accessToken ?? undefined)
      .then((data) => {
        if (active) setStudents(data)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'No se pudieron cargar los estudiantes')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [accessToken])

  async function loadStudentMoods(studentId: string) {
    if (studentMoods[studentId]) return
    try {
      const moods = await apiRequest<MoodRecord[]>(`/api/v1/mood/student/${studentId}`, {}, accessToken ?? undefined)
      setStudentMoods((prev) => ({ ...prev, [studentId]: moods }))
    } catch {
      // Ignore errors, mood data is optional
    }
  }

  function toggleStudent(studentId: string) {
    if (expandedStudent === studentId) {
      setExpandedStudent(null)
    } else {
      setExpandedStudent(studentId)
      loadStudentMoods(studentId)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Estudiantes" description="Todos los estudiantes registrados. Haz clic para ver sus reportes de ánimo individuales." />
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {loading ? (
        <p role="status" className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">Cargando estudiantes…</p>
      ) : students.length ? (
        <ul className="flex flex-col gap-2">
          {students.map((student) => (
            <li key={student.id} className="rounded-2xl border bg-card overflow-hidden">
              <button
                type="button"
                onClick={() => toggleStudent(student.id)}
                className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-muted/50 transition-colors"
                aria-expanded={expandedStudent === student.id}
              >
                <div className="flex items-center gap-4">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                    <User className="size-5" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-1">
                    <p className="font-medium">{student.full_name}</p>
                    <p className="text-sm text-muted-foreground">{student.email}</p>
                  </div>
                </div>
                <ChevronDown
                  className={cn(
                    'size-5 text-muted-foreground transition-transform',
                    expandedStudent === student.id && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              </button>
              {expandedStudent === student.id && (
                <div className="border-t bg-muted/30 p-4">
                  <p className="text-sm font-medium mb-3">Historial de ánimo</p>
                  {studentMoods[student.id]?.length ? (
                    <ul className="flex flex-col gap-2">
                      {studentMoods[student.id]!.map((mood, idx) => {
                        const moodInfo = getMood(mood.score)
                        return (
                          <li key={idx} className="flex items-center gap-3 rounded-xl bg-card p-3">
                            <span className="text-2xl" role="img" aria-label={moodInfo.label}>
                              {moodInfo.emoji}
                            </span>
                            <div className="flex flex-col gap-0.5">
                              <p className="font-medium">{formatDay(mood.recorded_on)} · {moodInfo.label}</p>
                              {mood.note ? <p className="text-sm text-muted-foreground text-pretty">{mood.note}</p> : null}
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No hay registros de ánimo aún.</p>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">No hay estudiantes registrados aún.</p>
      )}
    </div>
  )
}

export function AllAppointmentsView() {
  const { accessToken } = useZu()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    void apiRequest<Appointment[]>('/api/v1/appointments/all', {}, accessToken ?? undefined)
      .then((data) => {
        if (active) setAppointments(data)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'No se pudieron cargar las citas')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [accessToken])

  const formatDate = (dateStr: string) => new Date(dateStr + 'T00:00:00').toLocaleDateString('es-CO', { weekday: 'short', month: 'short', day: 'numeric' })

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Todas las citas" description="Vista general de todas las citas reservadas y canceladas." />
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {loading ? (
        <p role="status" className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">Cargando citas…</p>
      ) : appointments.length ? (
        <ul className="flex flex-col gap-3">
          {appointments.map((apt) => (
            <li key={apt.id} className="flex flex-col gap-4 rounded-3xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                  <Stethoscope className="size-5" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-1">
                  <p className="font-medium">{apt.student.full_name} ({apt.student.email})</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(apt.date)} · {apt.time} · {apt.counselor} · {apt.mode}
                  </p>
                </div>
              </div>
              <span className={cn(
                'rounded-full px-3 py-1 text-xs font-medium',
                apt.status === 'booked' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'
              )}>
                {apt.status === 'booked' ? 'Reservada' : 'Cancelada'}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">No hay citas reservadas aún.</p>
      )}
    </div>
  )
}