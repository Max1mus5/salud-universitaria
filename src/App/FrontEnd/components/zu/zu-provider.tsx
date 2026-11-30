'use client'

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  dayKey,
  type MoodEntry,
  type Role,
  type Slot,
  type User,
} from '@/lib/zu-data'
import { apiRequest } from '@/lib/zu-api'

type ApiUser = { full_name: string; email: string; role: Role }
type ApiMoodRecord = { recorded_on: string; score: number; note: string | null }
type ApiSlot = {
  id: string
  date: string
  time: string
  counselor: string
  mode: 'In person' | 'Online'
  taken_by_others: boolean
}
type ApiAppointment = {
  id: string
  slot_id: string
  date: string
  time: string
  counselor: string
  mode: 'In person' | 'Online'
  status: 'booked' | 'cancelled'
}

type ZuContextValue = {
  today: string
  user: User | null
  authLoading: boolean
  login: (user: User) => void
  logout: () => void
  slots: Slot[]
  myBookings: string[]
  bookSlot: (slotId: string) => void
  cancelBooking: (slotId: string) => void
  moveBooking: (fromSlotId: string, toSlotId: string) => void
  moodEntries: MoodEntry[]
  logMood: (entry: Omit<MoodEntry, 'date'>) => Promise<void>
}

const ZuContext = createContext<ZuContextValue | null>(null)

export function ZuProvider({ children }: { children: ReactNode }) {
  const [now] = useState(() => new Date())
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [slots, setSlots] = useState<Slot[]>([])
  const [appointments, setAppointments] = useState<ApiAppointment[]>([])
  const [moodEntries, setMoodEntries] = useState<MoodEntry[]>([])
  const myBookings = appointments.map((appointment) => appointment.slot_id)
  const today = dayKey(now)

  useEffect(() => {
    let active = true
    void apiRequest<ApiUser>('/api/v1/auth/me')
      .then((apiUser) => {
        if (active) setUser({ name: apiUser.full_name, email: apiUser.email, role: apiUser.role })
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setAuthLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!user) {
      setSlots([])
      setAppointments([])
      setMoodEntries([])
      return
    }

    let active = true
    void apiRequest<ApiMoodRecord[]>('/api/v1/mood')
      .then((records) => {
        if (active) {
          setMoodEntries(records.map((record) => ({
            date: record.recorded_on,
            mood: record.score,
            note: record.note ?? undefined,
          })))
        }
      })
      .catch(() => {
        if (active) setMoodEntries([])
      })
    return () => {
      active = false
    }
  }, [user])

  useEffect(() => {
    if (!user) return
    let active = true
    void Promise.all([
      apiRequest<ApiSlot[]>('/api/v1/appointments/slots'),
      user.role === 'student'
        ? apiRequest<ApiAppointment[]>('/api/v1/appointments/mine')
        : Promise.resolve([] as ApiAppointment[]),
    ])
      .then(([apiSlots, apiAppointments]) => {
        if (!active) return
        setSlots(apiSlots.map((slot) => ({
          id: slot.id,
          date: slot.date,
          time: slot.time.slice(0, 5),
          counselor: slot.counselor,
          mode: slot.mode,
          takenByOthers: slot.taken_by_others,
        })))
        setAppointments(apiAppointments)
      })
      .catch(() => {
        if (active) {
          setSlots([])
          setAppointments([])
        }
      })
    return () => {
      active = false
    }
  }, [user])

  const value = useMemo<ZuContextValue>(
    () => ({
      today,
      user,
      authLoading,
      login: setUser,
      logout: () => {
        void apiRequest<void>('/api/v1/auth/logout', { method: 'POST' })
          .catch(() => undefined)
          .finally(() => setUser(null))
      },
      slots,
      myBookings,
      bookSlot: async (slotId) => {
        const appointment = await apiRequest<ApiAppointment>('/api/v1/appointments', {
          method: 'POST',
          body: JSON.stringify({ slot_id: slotId }),
        })
        setAppointments((current) => [...current, appointment])
        setSlots((current) => current.map((slot) => slot.id === slotId ? { ...slot, takenByOthers: true } : slot))
      },
      cancelBooking: async (slotId) => {
        const appointment = appointments.find((item) => item.slot_id === slotId)
        if (!appointment) throw new Error('Appointment not found.')
        await apiRequest<void>(`/api/v1/appointments/mine/${appointment.id}`, { method: 'DELETE' })
        setAppointments((current) => current.filter((item) => item.id !== appointment.id))
        setSlots((current) => current.map((slot) => slot.id === slotId ? { ...slot, takenByOthers: false } : slot))
      },
      moveBooking: async (fromSlotId, toSlotId) => {
        const appointment = appointments.find((item) => item.slot_id === fromSlotId)
        if (!appointment) throw new Error('Appointment not found.')
        const updated = await apiRequest<ApiAppointment>(`/api/v1/appointments/mine/${appointment.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ slot_id: toSlotId }),
        })
        setAppointments((current) => current.map((item) => item.id === appointment.id ? updated : item))
        setSlots((current) => current.map((slot) => {
          if (slot.id === fromSlotId) return { ...slot, takenByOthers: false }
          if (slot.id === toSlotId) return { ...slot, takenByOthers: true }
          return slot
        }))
      },
      moodEntries,
      logMood: async (entry) => {
        const record = await apiRequest<ApiMoodRecord>('/api/v1/mood', {
          method: 'POST',
          body: JSON.stringify({ score: entry.mood, note: entry.note }),
        })
        setMoodEntries((current) => [
          { date: record.recorded_on, mood: record.score, note: record.note ?? undefined },
          ...current.filter((existing) => existing.date !== record.recorded_on),
        ])
      },
    }),
    [today, user, authLoading, slots, appointments, moodEntries],
  )

  return <ZuContext.Provider value={value}>{children}</ZuContext.Provider>
}

export function useZu() {
  const context = useContext(ZuContext)
  if (!context) throw new Error('useZu must be used within ZuProvider')
  return context
}
