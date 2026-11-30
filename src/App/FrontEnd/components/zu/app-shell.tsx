'use client'

import { useState } from 'react'
import { BarChart3, CalendarDays, CalendarPlus, LogOut, MessageCircle, Smile, Users, Stethoscope, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Role } from '@/lib/zu-data'
import { cn } from '@/lib/utils'
import { AppointmentsView } from './appointments-view'
import { ChatView } from './chat-view'
import { MoodView } from './mood-view'
import { ReportsView } from './reports-view'
import { ScheduleView } from './schedule-view'
import { StudentsView } from './students-view'
import { AllAppointmentsView } from './students-view'
import { ZuLogo } from './zu-logo'
import { useZu } from './zu-provider'

type TabId = 'chat' | 'appointments' | 'mood' | 'reports' | 'schedule' | 'students' | 'allAppointments'
type Tab = { id: TabId; label: string; icon: LucideIcon }

const TABS_BY_ROLE: Record<Role, Tab[]> = {
  student: [
    { id: 'chat', label: 'Chat', icon: MessageCircle },
    { id: 'appointments', label: 'Citas', icon: CalendarDays },
    { id: 'mood', label: 'Ánimo', icon: Smile },
  ],
  coordinator: [
    { id: 'schedule', label: 'Horarios', icon: CalendarPlus },
    { id: 'reports', label: 'Reportes', icon: BarChart3 },
    { id: 'students', label: 'Estudiantes', icon: Users },
    { id: 'allAppointments', label: 'Todas las citas', icon: Stethoscope },
  ],
}

export function AppShell({ role }: { role: Role }) {
  const { user, logout } = useZu()
  const tabs = TABS_BY_ROLE[role]
  const [active, setActive] = useState<TabId>(tabs[0].id)
  const current = tabs.some((tab) => tab.id === active) ? active : tabs[0].id

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col gap-8 border-r bg-sidebar p-6 md:flex print:hidden">
        <ZuLogo showTagline />
        <nav aria-label="Principal" className="flex flex-col gap-1">
          {tabs.map((tab) => (
            <NavButton key={tab.id} tab={tab} active={current === tab.id} onClick={() => setActive(tab.id)} variant="sidebar" />
          ))}
        </nav>
        <div className="mt-auto">
          <AccountPanel />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur md:hidden print:hidden">
          <ZuLogo />
          <div className="flex min-w-0 items-center gap-2">
            <span className="max-w-32 truncate text-sm text-muted-foreground">
              {role === 'coordinator' ? 'Coordinador' : user?.name}
            </span>
            <Button
              variant="outline"
              className="h-10 gap-2 rounded-xl px-3"
              onClick={logout}
              aria-label="Cerrar sesión y cambiar de cuenta"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span>Cerrar sesión</span>
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-32 md:px-10 md:py-12">
          {current === 'chat' && <ChatView />}
          {current === 'appointments' && <AppointmentsView />}
          {current === 'mood' && <MoodView />}
          {current === 'reports' && role === 'coordinator' && <ReportsView />}
          {current === 'schedule' && role === 'coordinator' && <ScheduleView />}
          {current === 'students' && role === 'coordinator' && <StudentsView />}
          {current === 'allAppointments' && role === 'coordinator' && <AllAppointmentsView />}
        </main>
      </div>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-10 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden"
      >
        <div className="mx-auto flex max-w-md">
          {tabs.map((tab) => (
            <NavButton key={tab.id} tab={tab} active={current === tab.id} onClick={() => setActive(tab.id)} variant="bottom" />
          ))}
        </div>
      </nav>

    </div>
  )
}

function NavButton({ tab, active, onClick, variant }: { tab: Tab; active: boolean; onClick: () => void; variant: 'sidebar' | 'bottom' }) {
  const Icon = tab.icon
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
        variant === 'sidebar'
          ? cn('flex h-12 items-center gap-3 rounded-xl px-4 text-left font-medium', active ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')
          : cn('flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium', active ? 'text-primary' : 'text-muted-foreground'),
      )}
    >
      <span className={cn(variant === 'bottom' && 'flex h-8 w-14 items-center justify-center rounded-full', variant === 'bottom' && active && 'bg-secondary')}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      {tab.label}
    </button>
  )
}

function AccountPanel() {
  const { user, logout } = useZu()
  if (!user) return null
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-background p-4">
      <div className="flex flex-col">
        <p className="font-medium">{user.role === 'coordinator' ? 'Coordinador' : user.name}</p>
        <p className="text-sm text-muted-foreground capitalize">{user.role} vista</p>
      </div>
      <Button variant="ghost" className="h-11 justify-start gap-2 rounded-xl" onClick={logout}>
        <LogOut className="size-4" aria-hidden="true" />
        Cerrar sesión
      </Button>
    </div>
  )
}