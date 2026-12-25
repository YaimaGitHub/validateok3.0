"use client"

import { useActionState } from "react"
import { Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { loginAction, type LoginState } from "@/lib/access-actions"
import { BrandMark } from "@/components/brand-mark"
import { useLocalNow } from "@/hooks/use-local-now"
import { getTimeOfDayGreeting } from "@/lib/local-time"
import { EliteBackdrop } from "@/components/access/elite-backdrop"
import { GreetingText } from "@/components/access/greeting-text"

const INITIAL_STATE: LoginState = { error: null }

export function AccessGate() {
  const [state, formAction, isPending] = useActionState(loginAction, INITIAL_STATE)
  const now = useLocalNow()
  const greeting = now
    ? `${getTimeOfDayGreeting(now)}, la fuerza. Mi nombre es UPLINK, ¿en qué te puedo servir hoy?`
    : ""

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-console px-4 py-10">
      <EliteBackdrop />
      <section
        aria-labelledby="access-title"
        className="animate-fade-up surface-elevated surface-glass w-full max-w-sm rounded-2xl border border-border/70 p-6 md:p-8"
      >
        <p className="mb-4 flex items-center justify-center gap-2 text-[0.65rem] font-semibold tracking-[0.25em] text-destructive uppercase">
          <span className="alert-dot" aria-hidden="true" />
          Zona restringida // Auth requerida
        </p>
        <div className="mb-6 flex flex-col items-center gap-4 text-center">
          <BrandMark className="h-20 w-20 rounded-2xl" />
          <div className="space-y-1">
            <h1 id="access-title" className="text-xl font-bold tracking-tight text-foreground">
              <span className="glitch" data-text="UPLINK_LICENSES">
                UPLINK_LICENSES
              </span>
            </h1>
            <p aria-live="polite" className="min-h-6 text-base font-medium text-foreground">
              {greeting ? <GreetingText text={greeting} /> : null}
            </p>
            <p className="text-sm text-muted-foreground">Acceso restringido. Introduzca la contraseña para continuar.</p>
          </div>
        </div>

        <form action={formAction} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="access-password" className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              Contraseña de acceso
            </Label>
            <Input
              id="access-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={256}
              aria-invalid={state.error ? true : undefined}
              aria-describedby={state.error ? "access-error" : undefined}
            />
          </div>

          {state.error ? (
            <p id="access-error" role="alert" className="text-sm font-medium text-destructive">
              {state.error}
            </p>
          ) : null}

          <Button type="submit" className="w-full transition-transform active:scale-[0.99]" disabled={isPending}>
            {isPending ? "Comprobando..." : "Entrar"}
          </Button>
        </form>
      </section>
    </main>
  )
}
