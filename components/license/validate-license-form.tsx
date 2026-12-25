"use client"

import { useState, type FormEvent } from "react"
import { CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { HackerFx } from "@/components/license/hacker-fx"
import { LicenseValidationResult } from "@/components/license/license-validation-result"
import { triggerValidationBreach } from "@/lib/hacker-fx"
import type { ValidationResult } from "@/lib/license-types"

export function ValidateLicenseForm() {
  const [licenseKey, setLicenseKey] = useState("")
  const [keyError, setKeyError] = useState<string | null>(null)
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null)
  const [isValidating, setIsValidating] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedKey = licenseKey.trim()
    if (!trimmedKey) {
      setKeyError("Ingrese una clave de licencia")
      return
    }

    setKeyError(null)
    setIsValidating(true)

    try {
      const response = await fetch("/api/license/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ licenseKey: trimmedKey }),
      })
      const result = (await response.json()) as ValidationResult
      setValidationResult(result)
      triggerValidationBreach(result)
    } catch {
      const failure: ValidationResult = {
        isValid: false,
        message: "No se pudo conectar con el servidor de licencias",
      }
      setValidationResult(failure)
      triggerValidationBreach(failure)
    } finally {
      setIsValidating(false)
    }
  }

  const handleClear = () => {
    setLicenseKey("")
    setKeyError(null)
    setValidationResult(null)
  }

  return (
    <div className="space-y-6">
      <Card className="surface-elevated">
        <HackerFx />
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            Validar licencia
          </CardTitle>
          <CardDescription>
            Pegue la clave completa para comprobar su autenticidad, la fecha de activación y el estado.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="licenseKey">Clave de licencia</Label>
              <Textarea
                id="licenseKey"
                placeholder="Pegue aquí la clave de licencia completa..."
                value={licenseKey}
                onChange={(event) => setLicenseKey(event.target.value)}
                rows={4}
                spellCheck={false}
                autoComplete="off"
                className="font-mono text-sm"
                aria-invalid={Boolean(keyError)}
                aria-describedby={keyError ? "licenseKey-error" : "licenseKey-hint"}
              />
              {keyError ? (
                <p id="licenseKey-error" className="text-sm text-destructive">
                  {keyError}
                </p>
              ) : (
                <p id="licenseKey-hint" className="text-xs text-muted-foreground">
                  Formato: hash@id_licencia@fecha@dias@propietario. Los códigos manuales BITSELL (hash@días) se
                  validan en «Validar existente» junto con los datos de lic_info.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={handleClear} disabled={isValidating}>
                Limpiar
              </Button>
              <Button type="submit" disabled={isValidating} className="sm:w-auto">
                {isValidating ? "Validando..." : "Validar licencia"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <section aria-live="polite" aria-label="Resultado de la validación">
        {validationResult && <LicenseValidationResult result={validationResult} />}
      </section>
    </div>
  )
}
