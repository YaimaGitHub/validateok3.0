import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Label } from "@/components/ui/label"

interface LicenseFieldProps {
  id: string
  label: string
  icon: LucideIcon
  hint: string
  error?: string
  children: ReactNode
}

export function LicenseField({ id, label, icon: Icon, hint, error, children }: LicenseFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        {label}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}
