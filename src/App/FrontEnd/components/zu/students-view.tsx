'use client'

import { User, Stethoscope } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { PageHeader } from './page-header'
import { useZu } from './zu-provider'
import { apiRequest } from '@/lib/zu-api'

type Student = { id: string; full_name: string; email: string }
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
        if (active) setError(err instanceof Error ? err.message : 'Unable to load students')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [accessToken])

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Students" description="All registered students." />
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {loading ? (
        <p role="status" className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">Loading students…</p>
      ) : students.length ? (
        <ul className="flex flex-col gap-2">
          {students.map((student) => (
            <li key={student.id} className="flex items-center justify-between gap-4 rounded-2xl border bg-card p-4">
              <div className="flex items-center gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                  <User className="size-5" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-1">
                  <p className="font-medium">{student.full_name}</p>
                  <p className="text-sm text-muted-foreground">{student.email}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">No students registered yet.</p>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'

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
        if (active) setError(err instanceof Error ? err.message : 'Unable to load appointments')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [accessToken])

  const formatDate = (dateStr: string) => new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="All Appointments" description="Overview of all booked and cancelled appointments." />
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {loading ? (
        <p role="status" className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">Loading appointments…</p>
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
                {apt.status}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">No appointments booked yet.</p>
      )}
    </div>
  )
}