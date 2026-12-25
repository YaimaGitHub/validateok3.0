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
import { CurrentLicenseFields } from "@/components/license/current-license-fields"
import { GeneratedLicenseResult } from "@/components/license/generated-license-result"
import { HackerFx } from "@/components/license/hacker-fx"
import { LicenseField } from "@/components/license/license-field"
import { useLocalNow } from "@/hooks/use-local-now"
import {
  MAX_LICENSE_VALIDITY_DAYS,
  VIP_INFINITE_DAYS,
  VIP_VALIDITY_PRESETS,
  calculateExpirationDate,
  daysBetween,
  formatIsoDate,
  generateLicenseId,
  generateVipLicenseInputSchema,
  parseLocalDate,
  type GeneratedLicense,
} from "@/lib/license-types"

interface VipFormValues {
  licenseId: string
  ownerName: string
  validityDays: string
  activationDate: string
  currentSource: string
  currentActivationDate: string
  currentOwnerName: string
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
    currentSource: "",
    currentActivationDate: "",
    currentOwnerName: "",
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

  const installedStart = parseLocalDate(values.currentActivationDate)
  const targetExpiration = expirationDate ? parseLocalDate(expirationDate) : null
  const directDaysPreview = isInfinite
    ? VIP_INFINITE_DAYS
    : installedStart && targetExpiration
      ? daysBetween(installedStart, targetExpiration)
      : null
  const installedDiffers = Boolean(
    values.currentActivationDate &&
      values.currentOwnerName.trim() &&
      (values.currentActivationDate !== values.activationDate ||
        values.currentOwnerName.trim() !== values.ownerName.trim())
  )

  const updateField = (field: VipFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const parsed = generateVipLicenseInputSchema.safeParse({
      licenseId: values.licenseId,
      ownerName: values.ownerName,
      validityDays: values.validityDays,
      activationDate: values.activationDate,
      currentLicense: {
        activationDate: values.currentActivationDate,
        ownerName: values.currentOwnerName,
      },
    })
    if (!parsed.success) {
      const errors: VipFieldErrors = {}
      for (const issue of parsed.error.issues) {
        const [root, child] = issue.path.map(String)
        if (root === "currentLicense" && child === "activationDate") {
          errors.currentActivationDate ??= issue.message
        } else if (root === "currentLicense" && child === "ownerName") {
          errors.currentOwnerName ??= issue.message
        } else if (root === "licenseId" || root === "ownerName" || root === "validityDays" || root === "activationDate") {
          errors[root] ??= issue.message
        }
      }
      setFieldErrors(errors)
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
            infinito. Indique también los datos de la licencia instalada para que el código que acepta «Actualizar
            licencia» de BITSELL sobrescriba la licencia existente; su SQL reemplaza{" "}
            <span className="font-mono text-foreground">lic_info</span> y{" "}
            <span className="font-mono text-foreground">lic_code</span> con los datos nuevos.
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

            <CurrentLicenseFields
              idPrefix="vip"
              required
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
              errors={{
                activationDate: fieldErrors.currentActivationDate,
                ownerName: fieldErrors.currentOwnerName,
              }}
              title="Licencia instalada actualmente en el negocio (lic_info)"
              description="BITSELL verifica «Actualizar licencia» con password_verify(init + '-' + días + '-' + owner) usando la lic_info que ya está instalada. Copie el init y el owner de la fila id 1 del negocio, o pegue su clave actual o su SQL para autocompletarlos: con esos datos el código generado sobrescribe la licencia sin el error «no es válida para este negocio»."
            />

            {installedDiffers && (
              <p className="text-xs text-muted-foreground">
                El código directo conserva la fecha de activación, el propietario y el ID instalados; solo actualiza los
                días y la firma, con el mismo vencimiento que la licencia VIP. Para aplicar también el propietario, la
                fecha o el ID nuevos, ejecute el SQL generado.
              </p>
            )}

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
                <div>
                  <dt>Licencia instalada (init · owner)</dt>
                  <dd className="font-mono">
                    {values.currentActivationDate && values.currentOwnerName.trim()
                      ? `${values.currentActivationDate} · ${values.currentOwnerName.trim()}`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Días del código directo (qty)</dt>
                  <dd className={directDaysPreview && directDaysPreview > 0 ? "font-mono text-primary" : "font-mono"}>
                    {directDaysPreview && directDaysPreview > 0
                      ? `${directDaysPreview.toLocaleString("es-ES")} días desde el init instalado`
                      : "—"}
                  </dd>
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
          description="Clave VIP verificada. El código directo sobrescribe la licencia instalada desde «Actualizar licencia» de BITSELL y el SQL sustituye lic_info y lic_code por los datos nuevos."
        />
      )}
    </div>
  )
}
