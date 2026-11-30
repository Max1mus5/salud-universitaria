import { cn } from '@/lib/utils'

export function ZuLogo({ className, showTagline = false }: { className?: string; showTagline?: boolean }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span
        aria-hidden="true"
        className="flex size-10 items-center justify-center rounded-2xl bg-primary text-base font-bold tracking-tight text-primary-foreground"
      >
        ZU
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-lg font-semibold tracking-tight">ZU</span>
        {showTagline ? <span className="text-xs text-muted-foreground">Student wellbeing</span> : null}
      </span>
    </div>
  )
}
