import { cn } from '@/lib/utils'

export function ZuLogo({ className, showTagline = false }: { className?: string; showTagline?: boolean }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <img
        src="/Icon-zu.png"
        alt="ZU"
        aria-hidden="true"
        className="size-14 rounded-2xl object-contain"
      />
      {showTagline && (
        <span className="flex flex-col leading-tight">
          <span className="text-lg font-semibold tracking-tight">ZU</span>
          <span className="text-xs text-muted-foreground">Bienestar estudiantil</span>
        </span>
      )}
    </div>
  )
}