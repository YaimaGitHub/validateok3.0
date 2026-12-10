"use client"

import { useActionState } from "react"
import { Lock, Shield } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { loginAction, type LoginState } from "@/lib/access-actions"

const INITIAL_STATE: LoginState = { error: null }

export function AccessGate() {
  const [state, formAction, isPending] = useActionState(loginAction, INITIAL_STATE)

  return (
    <main className="flex min-h-screen items-center justify-center bg-console px-4 py-10">
      <section
        aria-labelledby="access-title"
        className="animate-fade-up surface-elevated surface-glass w-full max-w-sm rounded-2xl border border-border/70 p-6 md:p-8"
      >
        <div className="mb-6 flex flex-col items-center gap-4 text-center">
          <div className="brand-mark flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Shield className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 id="access-title" className="text-xl font-semibold tracking-tight text-foreground">
              Sistema de Licencias UPLINK
            </h1>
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
