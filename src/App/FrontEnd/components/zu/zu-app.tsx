'use client'

import { AppShell } from './app-shell'
import { AuthScreen } from './auth-screen'
import { useZu, ZuProvider } from './zu-provider'

function ZuRouter() {
  const { user, authLoading } = useZu()
  if (authLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-busy="true">
        <span className="sr-only">Restoring session</span>
        <span aria-hidden="true" className="size-10 animate-pulse rounded-2xl bg-primary/30" />
      </div>
    )
  }
  if (!user) return <AuthScreen />
  return <AppShell key={user.role} role={user.role} />
}

export default function ZuApp() {
  return (
    <ZuProvider>
      <ZuRouter />
    </ZuProvider>
  )
}
