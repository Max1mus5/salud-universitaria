export type Role = 'student' | 'coordinator'

export type User = {
  name: string
  email: string
  role: Role
}

export type Slot = {
  id: string
  date: string
  time: string
  counselor: string
  mode: 'In person' | 'Online'
  takenByOthers: boolean
}

export type MoodEntry = {
  date: string
  mood: number
  note?: string
}

export const MOODS = [
  { value: 1, emoji: '😢', label: 'Very low' },
  { value: 2, emoji: '🙁', label: 'Low' },
  { value: 3, emoji: '😐', label: 'Okay' },
  { value: 4, emoji: '🙂', label: 'Good' },
  { value: 5, emoji: '😄', label: 'Great' },
] as const

export function getMood(value: number) {
  return MOODS[Math.min(Math.max(Math.round(value), 1), 5) - 1]
}

export function dayKey(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(date: Date, days: number) {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

export function formatDay(key: string, options?: Intl.DateTimeFormatOptions) {
  return new Date(`${key}T00:00:00`).toLocaleDateString(
    'en-US',
    options ?? { weekday: 'short', month: 'short', day: 'numeric' },
  )
}

export const FAQS = [
  {
    id: 'journal',
    question: 'Help me reflect on how I am feeling today.',
  },
  {
    id: 'pai',
    question: 'Help me organize what I want to discuss with psychology or PAI.',
  },
  {
    id: 'privacy',
    question: 'What should I avoid sharing in this chat?',
  },
  {
    id: 'services',
    question: 'How can I find official university wellbeing support?',
  },
  {
    id: 'stress',
    question: 'I feel stressed about exams. Can you help me think it through?',
  },
] as const

export const POLICY_SECTIONS = [
  {
    title: 'Draft status',
    body: 'This is a technical draft and has not been approved by the university or reviewed as legal advice. Institutional approval is required before production use.',
  },
  {
    title: 'Chatbot messages',
    body: 'When you use the AI chatbot, the message and up to four recent conversation turns are sent to Google Gemini to generate a response. Do not include your name, student ID, contact details, diagnosis, or other sensitive information.',
  },
  {
    title: 'Processing and storage',
    body: 'ZU does not store chatbot messages in its database. Google processes the request; its retention and data-use terms have not yet been reviewed or approved for this project.',
  },
  {
    title: 'Other account data',
    body: 'The backend stores account and consent records. Appointment and mood data features are still in development. Their retention periods and access procedures are not yet finalized.',
  },
  {
    title: 'Institutional channels',
    body: 'University identity verification and official urgent-help contact details are not integrated yet. Confirmed contact and data-rights channels must be provided by the university.',
  },
] as const
