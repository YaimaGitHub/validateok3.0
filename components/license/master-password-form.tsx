"use client"

import { useState, type FormEvent } from "react"
import { AlertCircle, Lock, Shield } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { CopyButton } from "@/components/license/copy-button"
import { LicenseField } from "@/components/license/license-field"
import {
  masterPasswordInputSchema,
  type MasterPasswordHashResponse,
} from "@/lib/master-password-types"

export function MasterPasswordHashForm() {
  const [password, setPassword] = useState("")
  const [adminSecret, setAdminSecret] = useState("")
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
          "x-license-admin-secret": adminSecret,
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
    } catch {
      setRequestError("No se pudo conectar con el servidor de licencias")
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card>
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
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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

              <LicenseField
                id="adminSecret"
                label="Clave de administrador"
                icon={Shield}
                hint="Se envía solo en esta petición y no se guarda."
              >
                <Input
                  id="adminSecret"
                  type="password"
                  autoComplete="off"
                  value={adminSecret}
                  onChange={(event) => setAdminSecret(event.target.value)}
                />
              </LicenseField>
            </div>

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
        <Card>
          <CardHeader>
            <CardTitle>Hash generado</CardTitle>
            <CardDescription>
              Copie este valor en la variable MASTER_PASSWORD_HASH del sistema UPLINK POS.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <code className="block break-all rounded-md border border-border bg-muted p-4 font-mono text-sm text-foreground">
              {generatedHash}
            </code>
            <div className="flex justify-end">
              <CopyButton value={generatedHash} label="Copiar hash" />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
