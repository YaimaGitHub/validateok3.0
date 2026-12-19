"use client"

import { useEffect, useState, type FormEvent } from "react"
import { AlertCircle, Calendar, Clock, Hash, Key, Lock, User } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { GeneratedLicenseResult } from "@/components/license/generated-license-result"
import { LicenseField } from "@/components/license/license-field"
import { useLocalNow } from "@/hooks/use-local-now"
import {
  MAX_VALIDITY_DAYS,
  calculateExpirationDate,
  formatIsoDate,
  generateLicenseId,
  generateLicenseInputSchema,
  type GeneratedLicense,
} from "@/lib/license-types"

interface GenerateFormValues {
  licenseId: string
  ownerName: string
  validityDays: string
  activationDate: string
}

type GenerateFormField = keyof GenerateFormValues
type GenerateFieldErrors = Partial<Record<GenerateFormField, string>>

const DEFAULT_VALIDITY_DAYS = "365"
const VALIDITY_PRESETS = [
  { label: "30 días", days: "30" },
  { label: "1 año", days: "365" },
  { label: "2 años", days: "730" },
  { label: "5 años", days: "1825" },
]

function createInitialValues(): GenerateFormValues {
  return {
    licenseId: "",
    ownerName: "",
    validityDays: DEFAULT_VALIDITY_DAYS,
    activationDate: "",
  }
}

export function GenerateLicenseForm() {
  const [values, setValues] = useState<GenerateFormValues>(createInitialValues)
  const [fieldErrors, setFieldErrors] = useState<GenerateFieldErrors>({})
  const [requestError, setRequestError] = useState<string | null>(null)
  const [generatedLicense, setGeneratedLicense] = useState<GeneratedLicense | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [adminSecret, setAdminSecret] = useState("")
  const today = useLocalNow()

  useEffect(() => {
    if (!today) return
    setValues((current) => (current.activationDate ? current : { ...current, activationDate: formatIsoDate(today) }))
  }, [today])

  const expirationDate = calculateExpirationDate(values.activationDate, Number(values.validityDays))

  const updateField = (field: GenerateFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const parsed = generateLicenseInputSchema.safeParse(values)
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors
      setFieldErrors({
        licenseId: errors.licenseId?.[0],
        ownerName: errors.ownerName?.[0],
        validityDays: errors.validityDays?.[0],
        activationDate: errors.activationDate?.[0],
      })
      return
    }

    setFieldErrors({})
    setRequestError(null)
    setIsGenerating(true)

    try {
      const response = await fetch("/api/license/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-license-admin-secret": adminSecret,
        },
        body: JSON.stringify(parsed.data),
      })
      const data = await response.json()

      if (!response.ok) {
        setRequestError(data.error ?? "Error al generar la licencia")
        return
      }

      setGeneratedLicense(data as GeneratedLicense)
    } catch {
      setRequestError("No se pudo conectar con el servidor de licencias")
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div className="space-y-6">
      <Card className="surface-elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" aria-hidden="true" />
            Generar nueva licencia
          </CardTitle>
          <CardDescription>
            Complete los datos del cliente. La clave y el SQL se generan con el formato del sistema UPLINK.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <LicenseField
                id="licenseId"
                label="ID de licencia"
                icon={Hash}
                hint="Letras, números, guion o guion bajo. Máximo 64 caracteres."
                error={fieldErrors.licenseId}
              >
                <div className="flex gap-2">
                  <Input
                    id="licenseId"
                    placeholder="Ej: 1779504437"
                    autoComplete="off"
                    value={values.licenseId}
                    onChange={(event) => updateField("licenseId", event.target.value)}
                    aria-invalid={Boolean(fieldErrors.licenseId)}
                    aria-describedby={fieldErrors.licenseId ? "licenseId-error" : "licenseId-hint"}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => updateField("licenseId", generateLicenseId())}
                  >
                    Generar
                  </Button>
                </div>
              </LicenseField>

              <LicenseField
                id="ownerName"
                label="Nombre del propietario"
                icon={User}
                hint="Nombre del negocio o cliente. No puede contener el carácter @."
                error={fieldErrors.ownerName}
              >
                <Input
                  id="ownerName"
                  placeholder="Ej: Mi Negocio S.A."
                  autoComplete="off"
                  value={values.ownerName}
                  onChange={(event) => updateField("ownerName", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.ownerName)}
                  aria-describedby={fieldErrors.ownerName ? "ownerName-error" : "ownerName-hint"}
                />
              </LicenseField>

              <LicenseField
                id="activationDate"
                label="Fecha de activación"
                icon={Calendar}
                hint="Primer día en que la licencia es válida."
                error={fieldErrors.activationDate}
              >
                <Input
                  id="activationDate"
                  type="date"
                  value={values.activationDate}
                  onChange={(event) => updateField("activationDate", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.activationDate)}
                  aria-describedby={fieldErrors.activationDate ? "activationDate-error" : "activationDate-hint"}
                />
              </LicenseField>

              <LicenseField
                id="validityDays"
                label="Días de validez"
                icon={Clock}
                hint={`Duración de la licencia en días (1 a ${MAX_VALIDITY_DAYS.toLocaleString("es-ES")}).`}
                error={fieldErrors.validityDays}
              >
                <Input
                  id="validityDays"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_VALIDITY_DAYS}
                  placeholder="365"
                  value={values.validityDays}
                  onChange={(event) => updateField("validityDays", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.validityDays)}
                  aria-describedby={fieldErrors.validityDays ? "validityDays-error" : "validityDays-hint"}
                />
                <div className="flex flex-wrap gap-2 pt-2">
                  {VALIDITY_PRESETS.map((preset) => (
                    <Button
                      key={preset.days}
                      type="button"
                      size="sm"
                      variant={values.validityDays === preset.days ? "secondary" : "outline"}
                      onClick={() => updateField("validityDays", preset.days)}
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
              </LicenseField>
            </div>

            <LicenseField
              id="adminSecret"
              label="Clave de administrador"
              icon={Lock}
              hint="Necesaria para generar licencias. Se envía solo en esta petición y no se guarda."
            >
              <Input
                id="adminSecret"
                type="password"
                autoComplete="off"
                value={adminSecret}
                onChange={(event) => setAdminSecret(event.target.value)}
              />
            </LicenseField>

            {requestError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>No se pudo generar la licencia</AlertTitle>
                <AlertDescription>{requestError}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                {expirationDate
                  ? `Vence el ${expirationDate}`
                  : "Indique una fecha y días válidos para calcular el vencimiento"}
              </p>
              <Button type="submit" disabled={isGenerating} className="sm:w-auto">
                {isGenerating ? "Generando..." : "Generar licencia"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {generatedLicense && <GeneratedLicenseResult license={generatedLicense} />}
    </div>
  )
}
