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
import { Label } from "@/components/ui/label"
import { useLocalNow } from "@/hooks/use-local-now"
import {
  MAX_LICENSE_VALIDITY_DAYS,
  VIP_INFINITE_DAYS,
  VIP_VALIDITY_PRESETS,
  addDaysToIsoDate,
  calculateExpirationDate,
  calculateValidityDays,
  daysBetween,
  formatIsoDate,
  generateLicenseId,
  generateVipLicenseInputSchema,
  parseLocalDate,
  resolveVipPresetDays,
  type GeneratedLicense,
} from "@/lib/license-types"
import { BREACH_LABELS, triggerBreach } from "@/lib/hacker-fx"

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
  const [expirationError, setExpirationError] = useState<string | null>(null)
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
    !isInfinite && Number.isInteger(validityNumber) && validityNumber >= 1
      ? calculateExpirationDate(values.activationDate, validityNumber)
      : null

  const activationStart = parseLocalDate(values.activationDate)
  const installedStart = parseLocalDate(values.currentActivationDate)
  const targetExpiration = expirationDate ? parseLocalDate(expirationDate) : null
  const todayStart = today ? new Date(today.getFullYear(), today.getMonth(), today.getDate()) : null
  const directDaysPreview = isInfinite
    ? VIP_INFINITE_DAYS
    : installedStart && targetExpiration
      ? daysBetween(installedStart, targetExpiration)
      : null
  // Días ya transcurridos del init instalado que el código directo suma a los días de validez.
  const directElapsedPreview =
    installedStart && activationStart && !isInfinite ? daysBetween(installedStart, activationStart) : null
  // Después de aplicar el código directo, BITSELL calcula los días restantes desde el init instalado.
  const directRemainingAfter = todayStart && targetExpiration ? daysBetween(todayStart, targetExpiration) : null
  const installedDiffers = Boolean(
    values.currentActivationDate &&
      values.currentOwnerName.trim() &&
      (values.currentActivationDate !== values.activationDate ||
        values.currentOwnerName.trim() !== values.ownerName.trim())
  )

  const updateField = (field: VipFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handleActivationDateChange = (value: string) => {
    setExpirationError(null)
    setFieldErrors((current) => ({ ...current, activationDate: undefined, validityDays: undefined }))
    updateField("activationDate", value)
  }

  const handleValidityDaysChange = (value: string) => {
    setExpirationError(null)
    setFieldErrors((current) => ({ ...current, validityDays: undefined }))
    updateField("validityDays", value)
  }

  const handleExpirationDateChange = (value: string) => {
    setFieldErrors((current) => ({ ...current, validityDays: undefined }))
    if (!value) {
      setExpirationError(null)
      updateField("validityDays", "")
      return
    }

    const days = calculateValidityDays(values.activationDate, value)
    if (days === null) {
      setExpirationError("Indique primero la fecha de activación.")
      return
    }
    if (days < 1) {
      setExpirationError("La fecha de vencimiento debe ser posterior a la fecha de activación.")
      return
    }
    if (days > MAX_LICENSE_VALIDITY_DAYS) {
      setExpirationError(
        `La fecha de vencimiento no puede superar ${MAX_LICENSE_VALIDITY_DAYS.toLocaleString("es-ES")} días desde la activación.`
      )
      return
    }

    setExpirationError(null)
    updateField("validityDays", String(days))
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
        body: JSON.stringify({
          ...parsed.data,
          clientDate: today ? formatIsoDate(today) : undefined,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        setRequestError(data.error ?? "Error al generar la licencia VIP")
        return
      }

      setGeneratedLicense(data as GeneratedLicense)
      triggerBreach(BREACH_LABELS.vipForged)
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
                  onChange={(event) => handleActivationDateChange(event.target.value)}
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
                    ? `Tiempo infinito activado: ${VIP_INFINITE_DAYS.toLocaleString("es-ES")} días, el valor que UPLINK usa para una licencia sin vencimiento. Escriba otro número o elija un tramo para quitarlo.`
                    : `La licencia vale exactamente estos días desde la fecha de activación (1 a ${MAX_LICENSE_VALIDITY_DAYS.toLocaleString("es-ES")}).`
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
                  onChange={(event) => handleValidityDaysChange(event.target.value)}
                  aria-invalid={Boolean(fieldErrors.validityDays)}
                  aria-describedby={fieldErrors.validityDays ? "vipValidityDays-error" : "vipValidityDays-hint"}
                />
                <div className="flex flex-wrap gap-2 pt-2" role="group" aria-label="Tramos de validez VIP">
                  {VIP_VALIDITY_PRESETS.map((preset) => {
                    const presetIsInfinite = preset.days >= VIP_INFINITE_DAYS
                    const presetDays = presetIsInfinite
                      ? VIP_INFINITE_DAYS
                      : resolveVipPresetDays(preset, values.activationDate)
                    const isActive = validityNumber === presetDays
                    return (
                      <Button
                        key={preset.label}
                        type="button"
                        size="sm"
                        variant="outline"
                        className={presetIsInfinite ? "hacker-chip hacker-chip-infinite" : "hacker-chip"}
                        data-active={isActive}
                        aria-pressed={isActive}
                        onClick={() => {
                          setExpirationError(null)
                          setFieldErrors((current) => ({ ...current, validityDays: undefined }))
                          updateField("validityDays", String(presetDays))
                        }}
                      >
                        {presetIsInfinite && <InfinityIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                        {preset.label}
                      </Button>
                    )
                  })}
                </div>
                <div className="space-y-1.5 pt-2">
                  <Label htmlFor="vipExpirationDate" className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    Fecha de vencimiento (válida hasta)
                  </Label>
                  <Input
                    id="vipExpirationDate"
                    type="date"
                    min={
                      values.activationDate ? (addDaysToIsoDate(values.activationDate, 1) ?? undefined) : undefined
                    }
                    value={isInfinite ? "" : expirationDate ?? ""}
                    disabled={isInfinite}
                    onChange={(event) => handleExpirationDateChange(event.target.value)}
                    aria-invalid={Boolean(expirationError)}
                    aria-describedby={expirationError ? "vipExpirationDate-error" : "vipExpirationDate-hint"}
                  />
                  {isInfinite ? (
                    <p id="vipExpirationDate-hint" className="text-xs text-muted-foreground">
                      Tiempo infinito: la licencia no vence.
                    </p>
                  ) : expirationError ? (
                    <p id="vipExpirationDate-error" className="text-xs text-destructive">
                      {expirationError}
                    </p>
                  ) : (
                    <p id="vipExpirationDate-hint" className="text-xs text-muted-foreground">
                      Se calcula con los días de validez y la fecha de activación. Si la cambia, los días se ajustan
                      para que coincidan.
                    </p>
                  )}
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
              title="Licencia instalada actualmente en el negocio (lic_info)"
              description="BITSELL verifica «Actualizar licencia» con password_verify(init + '-' + días + '-' + owner) usando la lic_info que ya está instalada. Copie el init y el owner exactos de la fila id 1 del negocio, o pegue su clave/SQL para autocompletarlos y comprobar su firma: con esos datos el código directo se acepta sin el error «no es válida para este negocio»."
            />

            {installedDiffers && (
              <div className="space-y-1 rounded-md border border-border bg-background/60 p-3 text-xs text-muted-foreground">
                <p>
                  La fecha de activación o el propietario instalados son distintos de los de la licencia nueva. El
                  resultado mostrará dos caminos y debe usar solo uno:
                </p>
                <p>
                  <span className="font-medium text-foreground">Con SQL:</span> reemplaza lic_info y lic_code con los
                  datos nuevos; después del SQL solo sirve el código posterior al SQL (o no hace falta código si
                  recarga BITSELL e inicia sesión).
                </p>
                <p>
                  <span className="font-medium text-foreground">Sin SQL:</span> el código directo conserva la fecha, el
                  propietario y el ID instalados y solo actualiza días y firma, con el mismo vencimiento que la
                  licencia VIP. Si ejecuta el SQL, ya no use el código directo.
                </p>
              </div>
            )}

            {!isInfinite && directDaysPreview !== null && directDaysPreview < 1 && (
              <p className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-foreground" role="status">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                El vencimiento calculado no es posterior a la fecha de activación instalada: el código directo no se
                podrá generar. Use una fecha de activación o días que venzan después del init instalado, o aplique el
                SQL.
              </p>
            )}

            {!isInfinite &&
              directDaysPreview !== null &&
              directDaysPreview >= 1 &&
              directRemainingAfter !== null &&
              directRemainingAfter < 1 && (
                <p className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-foreground" role="status">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                  El vencimiento es hoy y BITSELL considera vencida una licencia con 0 días restantes: el código directo
                  se rechazaría o dejaría la licencia vencida al instante. Elija un vencimiento posterior a hoy o
                  aplique el SQL.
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
                  <dt>Días del código directo (qty total)</dt>
                  <dd className={directDaysPreview && directDaysPreview > 0 ? "font-mono text-primary" : "font-mono"}>
                    {directDaysPreview && directDaysPreview > 0
                      ? directElapsedPreview !== null &&
                        directElapsedPreview > 0 &&
                        directDaysPreview !== validityNumber
                        ? `${directDaysPreview.toLocaleString("es-ES")} días = ${validityNumber.toLocaleString("es-ES")} de validez + ${directElapsedPreview.toLocaleString("es-ES")} ya transcurridos desde ${values.currentActivationDate}`
                        : `${directDaysPreview.toLocaleString("es-ES")} días (coincide con los días de validez)`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>Días restantes al aplicarla</dt>
                  <dd className={directRemainingAfter && directRemainingAfter > 0 ? "font-mono text-primary" : "font-mono"}>
                    {isInfinite
                      ? "Sin vencimiento (∞)"
                      : Number.isInteger(validityNumber) && validityNumber >= 1 && directRemainingAfter !== null
                        ? `${directRemainingAfter.toLocaleString("es-ES")} días`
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
          description="Clave VIP verificada. Aplique un solo camino: con SQL (recomendado si la licencia está vencida) recargue BITSELL e inicie sesión de nuevo; sin SQL use el código directo en «Actualizar licencia». No mezcle ambos."
        />
      )}
    </div>
  )
}
