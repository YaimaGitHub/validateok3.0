"use client"

import { useEffect, useState, type FormEvent } from "react"
import { AlertCircle, Calendar, Clock, Hash, Key, Lock, RefreshCw, User } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { CurrentLicenseFields } from "@/components/license/current-license-fields"
import { GeneratedLicenseResult } from "@/components/license/generated-license-result"
import { HackerFx } from "@/components/license/hacker-fx"
import { LicenseField } from "@/components/license/license-field"
import { useLocalNow } from "@/hooks/use-local-now"
import {
  MAX_VALIDITY_DAYS,
  calculateExpirationDate,
  formatIsoDate,
  generateLicenseId,
  generateLicenseInputSchema,
  parseLicenseKey,
  planRenewal,
  type GeneratedLicense,
  type RenewalMode,
} from "@/lib/license-types"
import { BREACH_LABELS, triggerBreach } from "@/lib/hacker-fx"

interface GenerateFormValues {
  licenseId: string
  ownerName: string
  validityDays: string
  activationDate: string
  previousLicenseKey: string
  renewalMode: RenewalMode
  currentSource: string
  currentActivationDate: string
  currentOwnerName: string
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
    previousLicenseKey: "",
    renewalMode: "extend",
    currentSource: "",
    currentActivationDate: "",
    currentOwnerName: "",
  }
}

const RENEWAL_MODES: { mode: RenewalMode; label: string; description: string }[] = [
  { mode: "extend", label: "Renovar sumando días", description: "Suma los días que le quedan a la licencia actual." },
  { mode: "replace", label: "Sustituir", description: "La nueva vale solo los días indicados." },
]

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

  // Vista previa de la renovación: lee la clave pegada sin comprobar la firma (el servidor la verifica al generar).
  const previousKeyText = values.previousLicenseKey.trim()
  const previousLicense = previousKeyText ? parseLicenseKey(previousKeyText) : null
  const previousExpiration = previousLicense
    ? calculateExpirationDate(previousLicense.activationDate, previousLicense.validityDays)
    : null
  const renewalPlan =
    previousExpiration && Number.isInteger(Number(values.validityDays)) && Number(values.validityDays) > 0
      ? planRenewal(previousExpiration, values.activationDate, Number(values.validityDays), values.renewalMode)
      : null
  const renewalExpiration = renewalPlan
    ? calculateExpirationDate(renewalPlan.activationDate, renewalPlan.validityDays)
    : null

  const updateField = (field: GenerateFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const usingPreviousKey = Boolean(values.previousLicenseKey.trim())
    const parsed = generateLicenseInputSchema.safeParse({
      licenseId: values.licenseId,
      ownerName: values.ownerName,
      validityDays: values.validityDays,
      activationDate: values.activationDate,
      renewal: usingPreviousKey
        ? { previousLicenseKey: values.previousLicenseKey, mode: values.renewalMode }
        : undefined,
      currentLicense:
        !usingPreviousKey && values.currentActivationDate.trim() && values.currentOwnerName.trim()
          ? { activationDate: values.currentActivationDate, ownerName: values.currentOwnerName }
          : undefined,
    })
    if (!parsed.success) {
      const nextErrors: GenerateFieldErrors = {}
      for (const issue of parsed.error.issues) {
        const [root, child] = issue.path.map(String)
        if (root === "renewal") {
          nextErrors.previousLicenseKey ??= issue.message
        } else if (root === "currentLicense" && child === "activationDate") {
          nextErrors.currentActivationDate ??= issue.message
        } else if (root === "currentLicense" && child === "ownerName") {
          nextErrors.currentOwnerName ??= issue.message
        } else if (root === "licenseId" || root === "ownerName" || root === "validityDays" || root === "activationDate") {
          nextErrors[root] ??= issue.message
        }
      }
      setFieldErrors(nextErrors)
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
      triggerBreach(BREACH_LABELS.forged)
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
            <Key className="h-5 w-5" aria-hidden="true" />
            Generar licencia existente
          </CardTitle>
          <CardDescription>
            Complete los datos del cliente. La clave y el SQL se generan con el formato del sistema UPLINK.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <div className="stagger-fields grid grid-cols-1 gap-5 md:grid-cols-2">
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
                      variant="outline"
                      className="hacker-chip"
                      data-active={values.validityDays === preset.days}
                      aria-pressed={values.validityDays === preset.days}
                      onClick={() => updateField("validityDays", preset.days)}
                    >
                      {preset.label}
                    </Button>
                  ))}
                </div>
              </LicenseField>
            </div>

            <section className="space-y-4 rounded-lg border border-dashed border-border p-4" aria-labelledby="renewal-title">
              <div>
                <h3 id="renewal-title" className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Renovar una licencia existente (opcional)
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pegue la clave actual del cliente. Se verifica su firma y la nueva sustituye a la actual al aplicar
                  el SQL. El resultado incluye además el código{" "}
                  <code className="rounded bg-background px-1 font-mono text-foreground">hash@días</code> que acepta
                  «Actualizar licencia» de BITSELL, firmado sobre la fecha de activación original.
                </p>
              </div>

              <LicenseField
                id="previousLicenseKey"
                label="Clave de la licencia actual"
                icon={Key}
                hint="Déjelo vacío para generar una licencia nueva sin relación con otra."
                error={fieldErrors.previousLicenseKey}
              >
                <Textarea
                  id="previousLicenseKey"
                  rows={2}
                  spellCheck={false}
                  autoComplete="off"
                  className="font-mono text-xs"
                  placeholder="$2b$10$...@1106198026@2026-12-19@7000@Nuevo Vista Alegre"
                  value={values.previousLicenseKey}
                  onChange={(event) => {
                    const text = event.target.value
                    const parsedKey = text.trim() ? parseLicenseKey(text) : null
                    setValues((current) => ({
                      ...current,
                      previousLicenseKey: text,
                      ownerName: parsedKey && !current.ownerName ? parsedKey.ownerName : current.ownerName,
                    }))
                  }}
                  aria-invalid={Boolean(fieldErrors.previousLicenseKey)}
                />
              </LicenseField>

              {previousKeyText && !previousLicense && (
                <p className="text-sm text-destructive">
                  La clave no tiene el formato esperado (5 partes separadas por @).
                </p>
              )}

              {previousLicense && previousExpiration && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Modo de renovación">
                    {RENEWAL_MODES.map((option) => (
                      <Button
                        key={option.mode}
                        type="button"
                        size="sm"
                        role="radio"
                        aria-checked={values.renewalMode === option.mode}
                        variant={values.renewalMode === option.mode ? "secondary" : "outline"}
                        title={option.description}
                        onClick={() => updateField("renewalMode", option.mode)}
                      >
                        {option.label}
                      </Button>
                    ))}
                  </div>

                  <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-muted-foreground">Licencia actual</dt>
                      <dd className="font-mono text-foreground">
                        {previousLicense.licenseId} · {previousLicense.ownerName}
                      </dd>
                      <dd className="text-xs text-muted-foreground">Vence el {previousExpiration}</dd>
                    </div>
                    {renewalPlan && renewalExpiration && (
                      <div>
                        <dt className="text-xs text-muted-foreground">Licencia nueva</dt>
                        <dd className="font-mono text-foreground">
                          {renewalPlan.validityDays.toLocaleString("es-ES")} días
                          {renewalPlan.carriedDays > 0 && ` (${renewalPlan.carriedDays} de la actual + ${values.validityDays})`}
                        </dd>
                        <dd className="text-xs text-primary">Vencerá el {renewalExpiration}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}
            </section>

            {!previousKeyText && (
              <CurrentLicenseFields
                idPrefix="generate"
                source={values.currentSource}
                activationDate={values.currentActivationDate}
                ownerName={values.currentOwnerName}
                onSourceChange={(value) => {
                  setValues((current) => ({ ...current, currentSource: value }))
                  setFieldErrors((current) => ({
                    ...current,
                    currentActivationDate: undefined,
                    currentOwnerName: undefined,
                  }))
                }}
                onActivationDateChange={(value) => {
                  updateField("currentActivationDate", value)
                  setFieldErrors((current) => ({ ...current, currentActivationDate: undefined }))
                }}
                onOwnerNameChange={(value) => {
                  updateField("currentOwnerName", value)
                  setFieldErrors((current) => ({ ...current, currentOwnerName: undefined }))
                }}
                onParsed={(parsed) => {
                  setValues((current) => ({
                    ...current,
                    ownerName: current.ownerName.trim() ? current.ownerName : parsed.ownerName,
                  }))
                  setFieldErrors((current) => ({ ...current, ownerName: undefined }))
                }}
                errors={{
                  activationDate: fieldErrors.currentActivationDate,
                  ownerName: fieldErrors.currentOwnerName,
                }}
                title="Licencia instalada en el negocio (opcional, para el código directo)"
                description="Si va a reemplazar una licencia ya instalada sin ejecutar el SQL, indique el init y el owner de su fila lic_info (o pegue la clave/SQL actuales): con ellos se firma el código que «Actualizar licencia» de BITSELL acepta contra la licencia instalada. Si pegó la clave actual arriba, esos datos ya se toman de ella."
              />
            )}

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
                {(renewalExpiration ?? expirationDate)
                  ? `Vence el ${renewalExpiration ?? expirationDate}`
                  : "Indique una fecha y días válidos para calcular el vencimiento"}
              </p>
              <Button type="submit" disabled={isGenerating} className="sm:w-auto">
                {isGenerating ? "Generando..." : "Generar licencia existente"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {generatedLicense && <GeneratedLicenseResult license={generatedLicense} />}
    </div>
  )
}
