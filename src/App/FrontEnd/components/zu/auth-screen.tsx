'use client'

import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { apiRequest } from '@/lib/zu-api'
import { PolicyDialog } from './policy-dialog'
import { ZuLogo } from './zu-logo'
import { useZu } from './zu-provider'

type Mode = 'login' | 'register'
type AuthResponse = { user: { full_name: string; email: string; role: 'student' | 'coordinator' }; access_token: string }

function nameFromEmail(email: string) {
  const local = email.split('@')[0] || 'Student'
  return local.charAt(0).toUpperCase() + local.slice(1)
}

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login')

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-md flex-col gap-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <ZuLogo />
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold tracking-tight text-balance">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="text-muted-foreground text-pretty">A calm, private space for your wellbeing.</p>
          </div>
        </div>

        <div className="rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
          <div role="tablist" aria-label="Account" className="mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-muted p-1">
            {(['login', 'register'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                id={`tab-${tab}`}
                aria-selected={mode === tab}
                aria-controls={`panel-${tab}`}
                onClick={() => setMode(tab)}
                className={cn(
                  'h-11 rounded-xl text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
                  mode === tab ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {tab === 'login' ? 'Log in' : 'Register'}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${mode}`} aria-labelledby={`tab-${mode}`}>
            {mode === 'login' ? (
              <LoginForm onRegister={() => setMode('register')} />
            ) : (
              <RegisterForm onLogin={() => setMode('login')} />
            )}
          </div>
        </div>

        <p className="text-center text-sm text-muted-foreground">Your account is protected by ZU authentication.</p>
      </div>
    </main>
  )
}

function Field({
  id,
  label,
  ...props
}: { id: string; label: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="h-12 rounded-xl px-4 text-base" {...props} />
    </div>
  )
}

function LoginForm({ onRegister }: { onRegister: () => void }) {
  const { login } = useZu()
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setError('')
    setSubmitting(true)
    try {
      const result = await apiRequest<AuthResponse>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: data.get('email'), password: data.get('password') }),
      })
      login({ name: result.user.full_name, email: result.user.email, role: result.user.role }, result.access_token)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to log in.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Field id="login-email" name="email" label="Email" type="email" autoComplete="email" required />
      <Field id="login-password" name="password" label="Password" type="password" autoComplete="current-password" required />
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={submitting} className="mt-2 h-12 rounded-xl text-base">
        {submitting ? 'Logging in…' : 'Log in'}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        New to ZU?{' '}
        <button type="button" onClick={onRegister} className="font-medium text-primary underline underline-offset-4">
          Create a student account
        </button>
      </p>
    </form>
  )
}

function RegisterForm({ onLogin }: { onLogin: () => void }) {
  const { login } = useZu()
  const [accepted, setAccepted] = useState(false)
  const [policyOpen, setPolicyOpen] = useState(false)
  const [showError, setShowError] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!accepted) {
      setShowError(true)
      return
    }
    const data = new FormData(event.currentTarget)
    setRequestError('')
    setSubmitting(true)
    try {
const result = await apiRequest<AuthResponse>('/api/v1/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            full_name: data.get('name'),
            email: data.get('email'),
            password: data.get('password'),
            consent_accepted: true,
          }),
        })
        login({ name: result.user.full_name, email: result.user.email, role: result.user.role }, result.access_token)
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : 'Unable to create your account.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate={false}>
      <Field id="register-name" name="name" label="Full name" autoComplete="name" required />
      <Field id="register-email" name="email" label="Email" type="email" autoComplete="email" required />
      <Field id="register-password" name="password" label="Password" type="password" autoComplete="new-password" minLength={8} required aria-describedby="password-hint" />
      <p id="password-hint" className="-mt-3 text-xs text-muted-foreground">
        At least 8 characters.
      </p>

      <div
        className={cn(
          'flex items-start gap-3 rounded-2xl border p-4',
          showError && !accepted ? 'border-destructive bg-destructive/5' : 'bg-muted/40',
        )}
      >
        <Checkbox
          id="accept-policy"
          checked={accepted}
          onCheckedChange={(checked) => {
            setAccepted(checked === true)
            if (checked) setShowError(false)
          }}
          aria-describedby={showError && !accepted ? 'policy-error' : undefined}
          aria-invalid={showError && !accepted}
          className="mt-0.5 size-5"
        />
        <Label htmlFor="accept-policy" className="block text-sm leading-relaxed font-normal">
          I accept the{' '}
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault()
              setPolicyOpen(true)
            }}
            className="font-medium text-primary underline underline-offset-4 hover:no-underline"
          >
            Data Processing Policy
          </button>
          <span className="text-destructive"> *</span>
        </Label>
      </div>
      {showError && !accepted ? (
        <p id="policy-error" role="alert" className="-mt-3 text-sm text-destructive">
          Please accept the Data Processing Policy to create your account.
        </p>
      ) : null}
      {requestError ? <p role="alert" className="text-sm text-destructive">{requestError}</p> : null}

      <Button type="submit" disabled={!accepted || submitting} className="h-12 rounded-xl text-base">
        {submitting ? 'Creating account…' : 'Create account'}
      </Button>
      {!accepted ? (
        <p className="-mt-3 text-center text-xs text-muted-foreground">You must accept the policy to register.</p>
      ) : null}
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <button type="button" onClick={onLogin} className="font-medium text-primary underline underline-offset-4">
          Log in
        </button>
      </p>

      <PolicyDialog open={policyOpen} onOpenChange={setPolicyOpen} onAccept={() => {
        setAccepted(true)
        setShowError(false)
      }} />
    </form>
  )
}
