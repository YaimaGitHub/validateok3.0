"use client"

import { useState, type FormEvent } from "react"
import { AlertCircle, Lock } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { CopyButton } from "@/components/license/copy-button"
import { HackerFx } from "@/components/license/hacker-fx"
import { LicenseField } from "@/components/license/license-field"
import {
  masterPasswordInputSchema,
  type MasterPasswordHashResponse,
} from "@/lib/master-password-types"
import { BREACH_LABELS, triggerBreach } from "@/lib/hacker-fx"

export function MasterPasswordHashForm() {
  const [password, setPassword] = useState("")
  const [passwordError, setPasswordError] = useState<string | undefined>()
  const [requestError, setRequestError] = useState<string | null>(null)
  const [generatedHash, setGeneratedHash] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const parsed = masterPasswordInputSchema.safeParse({ password })
    if (!parsed.success) {
      setPasswordError(parsed.error.issues[0]?.message)
      return
    }

    setPasswordError(undefined)
    setRequestError(null)
    setIsGenerating(true)

    try {
      const response = await fetch("/api/license/master-hash", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(parsed.data),
      })
      const data = await response.json()

      if (!response.ok) {
        setGeneratedHash(null)
        setRequestError(data.error ?? "Error al generar el hash")
        return
      }

      setGeneratedHash((data as MasterPasswordHashResponse).hash)
      triggerBreach(BREACH_LABELS.hashed)
    } catch {
      setRequestError("No se pudo conectar con el servidor de licencias")
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card className="surface-elevated">
        <HackerFx />
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" aria-hidden="true" />
            Generar MASTER_PASSWORD_HASH
          </CardTitle>
          <CardDescription>
            Escriba la contraseña maestra. Se genera un hash bcrypt con prefijo $2y$, compatible con UPLINK POS.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <LicenseField
              id="masterPassword"
              label="Contraseña maestra"
              icon={Lock}
              hint="Mínimo 8 caracteres y máximo 72 bytes. No se guarda en ningún sitio."
              error={passwordError}
            >
              <Input
                id="masterPassword"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? "masterPassword-error" : "masterPassword-hint"}
              />
            </LicenseField>

            {requestError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>No se pudo generar el hash</AlertTitle>
                <AlertDescription>{requestError}</AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end border-t border-border pt-5">
              <Button type="submit" disabled={isGenerating} className="sm:w-auto">
                {isGenerating ? "Generando..." : "Generar hash"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {generatedHash && (
        <Card className="surface-elevated">
          <HackerFx />
          <CardHeader>
            <CardTitle>Hash generado</CardTitle>
            <CardDescription>
              Copie este valor en la variable MASTER_PASSWORD_HASH del sistema UPLINK POS.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Hash bcrypt compatible con UPLINK POS</p>
              <code className="block break-all rounded-lg border border-border bg-muted/60 p-4 font-mono text-sm leading-relaxed text-foreground">
                {generatedHash}
              </code>
            </div>
            <div className="flex justify-end">
              <CopyButton value={generatedHash} label="Copiar hash" />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
