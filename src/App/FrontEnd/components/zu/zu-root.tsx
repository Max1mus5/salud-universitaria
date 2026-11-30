'use client'

import dynamic from 'next/dynamic'

// Mock data is derived from the user's local date, so render on the client to avoid timezone hydration mismatches.
const ZuApp = dynamic(() => import('./zu-app'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-dvh items-center justify-center" aria-busy="true">
      <span className="sr-only">Loading ZU…</span>
      <span aria-hidden="true" className="size-10 animate-pulse rounded-2xl bg-primary/30" />
    </div>
  ),
})

export function ZuRoot() {
  return <ZuApp />
}
