"use client"

import { useEffect, useState, type FormEvent } from "react"
import {
  AlertCircle,
  Calendar,
  Clock,
  Crown,
  Hash,
  Infinity as InfinityIcon,
  Lock,
  ShieldCheck,
  User,
} from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { GeneratedLicenseResult } from "@/components/license/generated-license-result"
import { HackerFx } from "@/components/license/hacker-fx"
import { LicenseField } from "@/components/license/license-field"
import { useLocalNow } from "@/hooks/use-local-now"
import {
  MAX_LICENSE_VALIDITY_DAYS,
  VIP_INFINITE_DAYS,
  VIP_VALIDITY_PRESETS,
  calculateExpirationDate,
  formatIsoDate,
  generateLicenseId,
  generateVipLicenseInputSchema,
  type GeneratedLicense,
} from "@/lib/license-types"

interface VipFormValues {
  licenseId: string
  ownerName: string
  validityDays: string
  activationDate: string
}

type VipFormField = keyof VipFormValues
type VipFieldErrors = Partial<Record<VipFormField, string>>

const DEFAULT_VIP_DAYS = "365"

function createInitialValues(): VipFormValues {
  return {
    licenseId: "",
    ownerName: "",
    validityDays: DEFAULT_VIP_DAYS,
    activationDate: "",
  }
}

export function GenerateVipLicenseForm() {
  const [values, setValues] = useState<VipFormValues>(createInitialValues)
  const [fieldErrors, setFieldErrors] = useState<VipFieldErrors>({})
  const [requestError, setRequestError] = useState<string | null>(null)
  const [generatedLicense, setGeneratedLicense] = useState<GeneratedLicense | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [adminSecret, setAdminSecret] = useState("")
  const today = useLocalNow()

  useEffect(() => {
    if (!today) return
    setValues((current) => (current.activationDate ? current : { ...current, activationDate: formatIsoDate(today) }))
  }, [today])

  const validityNumber = Number(values.validityDays)
  const isInfinite = validityNumber >= VIP_INFINITE_DAYS
  const expirationDate =
    !isInfinite && Number.isInteger(validityNumber)
      ? calculateExpirationDate(values.activationDate, validityNumber)
      : null

  const updateField = (field: VipFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const parsed = generateVipLicenseInputSchema.safeParse(values)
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
      const response = await fetch("/api/license/generate-vip", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-license-admin-secret": adminSecret,
        },
        body: JSON.stringify(parsed.data),
      })
      const data = await response.json()

      if (!response.ok) {
        setRequestError(data.error ?? "Error al generar la licencia VIP")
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
      <Card className="surface-elevated vip-panel">
        <HackerFx />
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-primary" aria-hidden="true" />
              Generar licencia VIP
            </CardTitle>
            <span className="vip-badge">
              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              Acceso VIP
            </span>
          </div>
          <CardDescription>
            Licencia con la misma firma UPLINK y formato de 5 partes, con tramos VIP de validez y opción de tiempo
            infinito. Su SQL sustituye la licencia existente en{" "}
            <span className="font-mono text-foreground">lic_info</span> y{" "}
            <span className="font-mono text-foreground">lic_code</span>.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <div className="stagger-fields grid grid-cols-1 gap-5 md:grid-cols-2">
              <LicenseField
                id="vipLicenseId"
                label="ID de licencia"
                icon={Hash}
                hint="Letras, números, guion o guion bajo. Máximo 64 caracteres."
                error={fieldErrors.licenseId}
              >
                <div className="flex gap-2">
                  <Input
                    id="vipLicenseId"
                    placeholder="Ej: 1607249692"
                    autoComplete="off"
                    value={values.licenseId}
                    onChange={(event) => updateField("licenseId", event.target.value)}
                    aria-invalid={Boolean(fieldErrors.licenseId)}
                    aria-describedby={fieldErrors.licenseId ? "vipLicenseId-error" : "vipLicenseId-hint"}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="hacker-chip shrink-0"
                    onClick={() => updateField("licenseId", generateLicenseId())}
                  >
                    Generar
                  </Button>
                </div>
              </LicenseField>

              <LicenseField
                id="vipOwnerName"
                label="Nombre del propietario"
                icon={User}
                hint="Nombre del negocio o cliente. No puede contener el carácter @."
                error={fieldErrors.ownerName}
              >
                <Input
                  id="vipOwnerName"
                  placeholder="Ej: Vidabella"
                  autoComplete="off"
                  value={values.ownerName}
                  onChange={(event) => updateField("ownerName", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.ownerName)}
                  aria-describedby={fieldErrors.ownerName ? "vipOwnerName-error" : "vipOwnerName-hint"}
                />
              </LicenseField>

              <LicenseField
                id="vipActivationDate"
                label="Fecha de activación"
                icon={Calendar}
                hint="Primer día en que la licencia VIP es válida."
                error={fieldErrors.activationDate}
              >
                <Input
                  id="vipActivationDate"
                  type="date"
                  value={values.activationDate}
                  onChange={(event) => updateField("activationDate", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.activationDate)}
                  aria-describedby={
                    fieldErrors.activationDate ? "vipActivationDate-error" : "vipActivationDate-hint"
                  }
                />
              </LicenseField>

              <LicenseField
                id="vipValidityDays"
                label="Días de validez"
                icon={isInfinite ? InfinityIcon : Clock}
                hint={
                  isInfinite
                    ? `Tiempo infinito activado: ${VIP_INFINITE_DAYS.toLocaleString("es-ES")} días, el valor que UPLINK usa para una licencia sin vencimiento.`
                    : `Elija un tramo VIP o escriba los días (1 a ${MAX_LICENSE_VALIDITY_DAYS.toLocaleString("es-ES")}).`
                }
                error={fieldErrors.validityDays}
              >
                <Input
                  id="vipValidityDays"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_LICENSE_VALIDITY_DAYS}
                  placeholder="365"
                  className={isInfinite ? "font-hacker tracking-[0.2em] text-primary" : undefined}
                  value={values.validityDays}
                  disabled={isInfinite}
                  onChange={(event) => updateField("validityDays", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.validityDays)}
                  aria-describedby={fieldErrors.validityDays ? "vipValidityDays-error" : "vipValidityDays-hint"}
                />
                <div className="flex flex-wrap gap-2 pt-2" role="group" aria-label="Tramos de validez VIP">
                  {VIP_VALIDITY_PRESETS.map((preset) => {
                    const presetIsInfinite = preset.days >= VIP_INFINITE_DAYS
                    const isActive = validityNumber === preset.days
                    return (
                      <Button
                        key={preset.days}
                        type="button"
                        size="sm"
                        variant="outline"
                        className={presetIsInfinite ? "hacker-chip hacker-chip-infinite" : "hacker-chip"}
                        data-active={isActive}
                        aria-pressed={isActive}
                        onClick={() => updateField("validityDays", String(preset.days))}
                      >
                        {presetIsInfinite && <InfinityIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                        {preset.label}
                      </Button>
                    )
                  })}
                </div>
              </LicenseField>
            </div>

            <section className="vip-console" aria-label="Vista previa de la licencia VIP">
              <p className="vip-console-prompt">
                root@uplink:~$ preview --vip --sign bcrypt
                <span className="cursor-blink" aria-hidden="true" />
              </p>
              <dl className="vip-console-grid">
                <div>
                  <dt>ID de licencia</dt>
                  <dd className="font-mono">{values.licenseId || "—"}</dd>
                </div>
                <div>
                  <dt>Propietario</dt>
                  <dd>{values.ownerName || "—"}</dd>
                </div>
                <div>
                  <dt>Fecha de activación</dt>
                  <dd className="font-mono">{values.activationDate || "—"}</dd>
                </div>
                <div>
                  <dt>Días de validez</dt>
                  <dd className={isInfinite ? "font-mono text-primary" : "font-mono"}>
                    {isInfinite
                      ? `Tiempo infinito (${VIP_INFINITE_DAYS.toLocaleString("es-ES")} días)`
                      : Number.isInteger(validityNumber) && validityNumber > 0
                        ? `${validityNumber.toLocaleString("es-ES")} días`
                        : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Vencimiento</dt>
                  <dd className={expirationDate || isInfinite ? "font-mono text-primary" : "font-mono"}>
                    {isInfinite ? "Sin vencimiento (∞)" : expirationDate || "—"}
                  </dd>
                </div>
                <div>
                  <dt>Firma</dt>
                  <dd className="font-mono">bcrypt $2y$10 · fecha-días-propietario</dd>
                </div>
              </dl>
            </section>

            <LicenseField
              id="vipAdminSecret"
              label="Clave de administrador"
              icon={Lock}
              hint="Necesaria para generar licencias. Se envía solo en esta petición y no se guarda."
            >
              <Input
                id="vipAdminSecret"
                type="password"
                autoComplete="off"
                value={adminSecret}
                onChange={(event) => setAdminSecret(event.target.value)}
              />
            </LicenseField>

            {requestError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>No se pudo generar la licencia VIP</AlertTitle>
                <AlertDescription>{requestError}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col gap-4 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
                {isInfinite ? (
                  <InfinityIcon className="h-4 w-4 text-primary" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                )}
                {isInfinite
                  ? "Licencia VIP sin vencimiento"
                  : expirationDate
                    ? `Vence el ${expirationDate}`
                    : "Indique una fecha y días válidos para calcular el vencimiento"}
              </p>
              <Button type="submit" disabled={isGenerating} className="sm:w-auto">
                <Crown className="h-4 w-4" aria-hidden="true" />
                {isGenerating ? "Generando..." : "Generar licencia VIP"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {generatedLicense && (
        <GeneratedLicenseResult
          license={generatedLicense}
          title="Licencia VIP generada"
          description="Clave VIP verificada. Aplique el SQL para sustituir la licencia existente en lic_info y lic_code (bd_pos)."
        />
      )}
    </div>
  )
}
