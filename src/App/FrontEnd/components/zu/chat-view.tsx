'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, Bot, Info, LifeBuoy, Phone, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ApiError, apiRequest } from '@/lib/zu-api'
import { FAQS } from '@/lib/zu-data'
import { cn } from '@/lib/utils'
import { PageHeader } from './page-header'
import { useZu } from './zu-provider'

type NewMessage =
  | { from: 'bot' | 'user'; kind: 'text'; text: string }
  | { from: 'bot'; kind: 'urgent'; text: string; contacts: UrgentContact[] }
type Message = NewMessage & { id: number }
type UrgentContact = { name: string; detail: string; tel?: string | null }
type UrgentHelp = { message: string; contacts: UrgentContact[] }
type ChatReply = { response: string }
type ChatTurn = { role: 'user' | 'model'; text: string }

const GREETING: Message = {
  id: 0,
  from: 'bot',
  kind: 'text',
  text: 'Hola, soy el asistente de ZU. Elige una pregunta abajo y haré lo posible por ayudarte.',
}

export function ChatView() {
  const { accessToken } = useZu()
  const [messages, setMessages] = useState<Message[]>([GREETING])
  const [showMenu, setShowMenu] = useState(true)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState('')
  const [history, setHistory] = useState<ChatTurn[]>([])
  const nextId = useRef(1)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, showMenu])

  function push(...items: NewMessage[]) {
    setMessages((current) => [...current, ...items.map((item) => ({ ...item, id: nextId.current++ }))])
  }

  async function sendMessage(rawMessage: string) {
    const message = rawMessage.trim()
    if (!message || busy) return
    push({ from: 'user', kind: 'text', text: message })
    setShowMenu(false)
    setBusy(true)
    try {
      const reply = await apiRequest<ChatReply>('/api/v1/chatbot/message', {
        method: 'POST',
        body: JSON.stringify({ message, history: history.slice(-8) }),
      }, accessToken ?? undefined)
      push({ from: 'bot', kind: 'text', text: reply.response })
      setHistory((current) =>
        [
          ...current,
          { role: 'user' as const, text: message },
          { role: 'model' as const, text: reply.response },
        ].slice(-8),
      )
    } catch (requestError) {
      let errorMessage = 'ZU no pudo responder en este momento. Inténtalo de nuevo.'
      if (requestError instanceof ApiError) {
        if (requestError.status === 0) {
          errorMessage = 'No se pudo conectar con el backend de ZU. Comprueba que esté iniciado.'
        } else if (requestError.status === 401) {
          errorMessage = 'Tu sesión venció. Inicia sesión de nuevo para continuar.'
        } else if (requestError.status === 502) {
          errorMessage = 'Gemini no completó la respuesta esta vez. Puedes volver a intentarlo.'
        } else if (requestError.status === 503) {
          errorMessage = 'El chatbot no está configurado en el backend.'
        }
      }
      push({ from: 'bot', kind: 'text', text: errorMessage })
    } finally {
      setBusy(false)
    }
  }

  function askFaq(faqId: string) {
    const faq = FAQS.find((item) => item.id === faqId)
    if (faq) void sendMessage(faq.question)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = draft
    setDraft('')
    void sendMessage(message)
  }

  async function askUrgent() {
    if (busy) return
    push({ from: 'user', kind: 'text', text: 'Necesito ayuda urgente' })
    setShowMenu(false)
    setBusy(true)
    try {
      const response = await apiRequest<UrgentHelp>('/api/v1/chatbot/urgent-help', {}, accessToken ?? undefined)
      push({ from: 'bot', kind: 'urgent', text: response.message, contacts: response.contacts })
    } catch {
      push({
        from: 'bot',
        kind: 'text',
        text: 'Si estás en peligro inmediato, contacta a los servicios de emergencia locales. Los contactos verificados de la universidad no están disponibles en este momento.',
      })
    } finally {
      setBusy(false)
    }
  }

  function backToMenu() {
    push({ from: 'bot', kind: 'text', text: '¿En qué más puedo ayudarte?' })
    setShowMenu(true)
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Chat" description="Respuestas rápidas sobre los servicios de apoyo de ZU." />

      <Button
        onClick={askUrgent}
        disabled={busy}
        className="h-14 justify-start gap-3 rounded-2xl bg-urgent px-5 text-base text-urgent-foreground hover:bg-urgent/90"
      >
        <LifeBuoy className="size-5" aria-hidden="true" />Necesito ayuda urgente
      </Button>

      <section aria-label="Conversación" className="flex flex-col overflow-hidden rounded-3xl border bg-card shadow-sm">
        <div className="flex items-start gap-2 border-b bg-secondary/60 px-5 py-3 text-sm text-secondary-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>Este chatbot no sustituye la atención profesional.</p>
        </div>

        <div className="flex max-h-[55dvh] min-h-72 flex-col gap-3 overflow-y-auto p-5" aria-live="polite">
          {messages.map((message) => (
            <ChatBubble key={message.id} message={message} />
          ))}
          {busy ? <TypingIndicator /> : null}
          <div ref={endRef} />
        </div>

        <div className="border-t bg-muted/40 p-4">
          <div className="flex flex-col gap-3">
            {showMenu ? <div className="flex flex-col gap-2">
              <p className="px-1 text-sm font-medium text-muted-foreground">Preguntas frecuentes</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {FAQS.map((faq) => (
                  <Button
                    key={faq.id}
                    variant="outline"
                    onClick={() => askFaq(faq.id)}
                    disabled={busy}
                    className="h-auto min-h-12 justify-start rounded-xl bg-card px-4 py-3 text-left text-sm whitespace-normal"
                  >
                    {faq.question}
                  </Button>
                ))}
              </div>
            </div> : null}
            {busy ? null : (
              <form onSubmit={handleSubmit} className="flex gap-2">
                <Input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={1000}
                  aria-label="Mensaje para ZU"
                  placeholder="Haz una pregunta general sobre bienestar…"
                  className="h-12 min-w-0 rounded-xl px-4 text-base"
                />
                <Button type="submit" disabled={!draft.trim()} className="size-12 shrink-0 rounded-xl px-0" aria-label="Enviar mensaje">
                  <Send className="size-4" aria-hidden="true" />
                </Button>
              </form>
            )}
            {!showMenu ? <Button variant="secondary" onClick={backToMenu} disabled={busy} className="h-12 w-full gap-2 rounded-xl text-base sm:w-auto sm:px-6">
              <ArrowLeft className="size-4" aria-hidden="true" />
              Volver a preguntas
            </Button> : null}
          </div>
        </div>
      </section>
    </div>
  )
}

function ChatBubble({ message }: { message: Message }) {
  if (message.kind === 'urgent') {
    return (
      <div className="max-w-[90%] rounded-2xl rounded-tl-md border border-urgent/30 bg-urgent-soft p-4">
        <p className="font-medium">No tienes que pasar por esto solo.</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{message.text}</p>
        {message.contacts.length ? <ul className="mt-3 flex flex-col gap-2">
          {message.contacts.map((contact) => (
            <li key={contact.name}>
              <div className="flex min-h-12 items-center gap-3 rounded-xl bg-card px-4 py-2">
                <Phone className="size-4 shrink-0 text-urgent" aria-hidden="true" />
                <span className="flex flex-col">
                  <span className="text-sm font-medium">{contact.name}</span>
                  <span className="text-xs text-muted-foreground">{contact.detail}</span>
                </span>
                {contact.tel ? <a href={`tel:${contact.tel}`} className="ml-auto text-sm font-medium text-urgent">Llamar</a> : null}
              </div>
            </li>
          ))}
        </ul> : <p className="mt-3 text-sm text-muted-foreground">Los contactos verificados de la universidad no se han configurado aún.</p>}
      </div>
    )
  }

  const isUser = message.from === 'user'
  return (
    <div className={cn('flex items-end gap-2', isUser ? 'justify-end' : 'justify-start')}>
      {!isUser ? (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground" aria-hidden="true">
          <Bot className="size-4" />
        </span>
      ) : null}
      <p
        className={cn(
          'max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed',
          isUser ? 'rounded-tr-md bg-primary text-primary-foreground' : 'rounded-tl-md bg-muted text-foreground',
        )}
      >
        <span className="sr-only">{isUser ? 'Tú: ' : 'Asistente ZU: '}</span>
        {message.text}
      </p>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div role="status" aria-label="ZU está escribiendo" className="flex items-end gap-2 self-start">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground" aria-hidden="true">
        <Bot className="size-4" />
      </span>
      <span className="flex h-10 items-center gap-1 rounded-2xl rounded-tl-md bg-muted px-4 text-muted-foreground" aria-hidden="true">
        <span className="size-1.5 rounded-full bg-current animate-pulse motion-reduce:animate-none motion-reduce:opacity-70" style={{ animationDelay: '0ms' }} />
        <span className="size-1.5 rounded-full bg-current animate-pulse motion-reduce:animate-none motion-reduce:opacity-70" style={{ animationDelay: '180ms' }} />
        <span className="size-1.5 rounded-full bg-current animate-pulse motion-reduce:animate-none motion-reduce:opacity-70" style={{ animationDelay: '360ms' }} />
      </span>
    </div>
  )
}