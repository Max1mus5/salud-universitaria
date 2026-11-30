'use client'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { POLICY_SECTIONS } from '@/lib/zu-data'

type PolicyDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAccept: () => void
}

export function PolicyDialog({ open, onOpenChange, onAccept }: PolicyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="border-b p-6">
          <DialogTitle className="text-xl">Política de Tratamiento de Datos</DialogTitle>
          <DialogDescription>Borrador para revisión institucional. No envíes información personal o de salud sensible.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-5 overflow-y-auto p-6">
          {POLICY_SECTIONS.map((section) => (
            <section key={section.title} className="flex flex-col gap-1">
              <h3 className="font-medium">{section.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{section.body}</p>
            </section>
          ))}
        </div>
        <DialogFooter className="m-0 border-t p-4">
          <Button variant="outline" className="h-11 px-5" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          <Button
            className="h-11 px-5"
            onClick={() => {
              onAccept()
              onOpenChange(false)
            }}
          >
            Acepto
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}