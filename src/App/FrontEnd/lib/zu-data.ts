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
  { value: 1, emoji: '😢', label: 'Muy bajo' },
  { value: 2, emoji: '🙁', label: 'Bajo' },
  { value: 3, emoji: '😐', label: 'Regular' },
  { value: 4, emoji: '🙂', label: 'Bien' },
  { value: 5, emoji: '😄', label: 'Genial' },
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
    'es-CO',
    options ?? { weekday: 'short', month: 'short', day: 'numeric' },
  )
}

export const FAQS = [
  {
    id: 'journal',
    question: 'Ayúdame a reflexionar sobre cómo me siento hoy.',
  },
  {
    id: 'pai',
    question: 'Ayúdame a organizar lo que quiero comentar en psicología o PAI.',
  },
  {
    id: 'privacy',
    question: '¿Qué debo evitar compartir en este chat?',
  },
  {
    id: 'services',
    question: '¿Cómo encuentro apoyo oficial de bienestar universitario?',
  },
  {
    id: 'stress',
    question: 'Me siento estresado por los exámenes. ¿Me ayudas a pensarlo?',
  },
] as const

export const POLICY_SECTIONS = [
  {
    title: 'Estado del borrador',
    body: 'Este es un borrador técnico y no ha sido aprobado por la universidad ni revisado como asesoría legal. Se requiere aprobación institucional antes del uso en producción.',
  },
  {
    title: 'Mensajes del chatbot',
    body: 'Cuando usas el chatbot con IA, el mensaje y hasta cuatro turnos recientes de la conversación se envían a Google Gemini para generar una respuesta. No incluyas tu nombre, ID de estudiante, datos de contacto, diagnóstico ni otra información sensible.',
  },
  {
    title: 'Procesamiento y almacenamiento',
    body: 'ZU no guarda los mensajes del chatbot en su base de datos. Google procesa la solicitud; sus términos de retención y uso de datos no han sido revisados ni aprobados para este proyecto.',
  },
  {
    title: 'Otros datos de la cuenta',
    body: 'El backend almacena registros de cuenta y consentimiento. Las funciones de citas y registro de ánimo siguen en desarrollo. Sus periodos de retención y procedimientos de acceso aún no están finalizados.',
  },
  {
    title: 'Canales institucionales',
    body: 'La verificación de identidad universitaria y los contactos oficiales de ayuda urgente no están integrados aún. Los canales confirmados de contacto y derechos de datos deben ser provistos por la universidad.',
  },
] as const