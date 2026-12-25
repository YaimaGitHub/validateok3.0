"use client"

import { useState, type FormEvent } from "react"
import { AlertCircle, Calendar, Clock, Database, Hash, KeyRound, Lock, RefreshCw, ShieldCheck, User } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { GeneratedLicenseResult } from "@/components/license/generated-license-result"
import { HackerFx } from "@/components/license/hacker-fx"
import { LicenseField } from "@/components/license/license-field"
import { LicenseValidationResult } from "@/components/license/license-validation-result"
import { useLocalNow } from "@/hooks/use-local-now"
import {
  MAX_VALIDITY_DAYS,
  calculateExpirationDate,
  daysBetween,
  formatIsoDate,
  parseLegacyLicenseCode,
  parseLicInfoSql,
  parseLicenseKey,
  parseLocalDate,
  reissueLicenseInputSchema,
  validateExistingLicenseInputSchema,
  type GeneratedLicense,
  type ParsedLicenseKey,
  type ValidationResult,
} from "@/lib/license-types"
import { BREACH_LABELS, triggerBreach, triggerValidationBreach } from "@/lib/hacker-fx"

interface ExistingLicenseValues {
  hashString: string
  licenseId: string
  ownerName: string
  activationDate: string
  validityDays: string
}

type ExistingLicenseField = keyof ExistingLicenseValues
type ExistingLicenseErrors = Partial<Record<ExistingLicenseField, string>>

const EMPTY_VALUES: ExistingLicenseValues = {
  hashString: "",
  licenseId: "",
  ownerName: "",
  activationDate: "",
  validityDays: "",
}

const DEFAULT_REISSUE_DAYS = "365"

export function ValidateExistingLicenseForm() {
  const [values, setValues] = useState<ExistingLicenseValues>(EMPTY_VALUES)
  const [fieldErrors, setFieldErrors] = useState<ExistingLicenseErrors>({})
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null)
  const [isValidating, setIsValidating] = useState(false)
  const [detectedSource, setDetectedSource] = useState<"key" | "sql" | "legacy" | null>(null)
  const [parsedActivationDate, setParsedActivationDate] = useState<string | null>(null)
  const [adminSecret, setAdminSecret] = useState("")
  const [reissueResult, setReissueResult] = useState<GeneratedLicense | null>(null)
  const [reissueError, setReissueError] = useState<string | null>(null)
  const [isReissuing, setIsReissuing] = useState(false)
  const today = useLocalNow()

  const todayIso = today ? formatIsoDate(today) : ""
  const reissueActivationDate = values.activationDate || todayIso
  const reissueValidityDays = values.validityDays.trim() ? values.validityDays : DEFAULT_REISSUE_DAYS
  const reissueExpiration = reissueActivationDate
    ? calculateExpirationDate(reissueActivationDate, Number(reissueValidityDays))
    : null
  const reissueExpirationDate = reissueExpiration ? parseLocalDate(reissueExpiration) : null
  const reissueDaysRemaining =
    reissueExpirationDate && today ? daysBetween(today, reissueExpirationDate) : null

  const updateField = (field: ExistingLicenseField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const applyParsedKey = (parsed: ParsedLicenseKey, source: "key" | "sql") => {
    setValues({
      hashString: parsed.hashString,
      licenseId: parsed.licenseId,
      ownerName: parsed.ownerName,
      activationDate: parsed.activationDate,
      validityDays: String(parsed.validityDays),
    })
    setFieldErrors({})
    setDetectedSource(source)
    setParsedActivationDate(parsed.activationDate)
    setReissueResult(null)
    setReissueError(null)
  }

  const handleHashChange = (text: string) => {
    const trimmed = text.trim()

    const sqlRow = /(?:insert\s+(?:ignore\s+)?into|update\s+)/i.test(trimmed) ? parseLicInfoSql(trimmed) : null
    if (sqlRow) {
      applyParsedKey(sqlRow, "sql")
      return
    }

    const parsedKey = trimmed.includes("@") ? parseLicenseKey(trimmed) : null
    if (parsedKey) {
      applyParsedKey(parsedKey, "key")
      return
    }

    const legacyCode = parseLegacyLicenseCode(trimmed)
    if (legacyCode) {
      setValues((current) => ({
        ...current,
        hashString: legacyCode.hashString,
        validityDays: String(legacyCode.validityDays),
      }))
      setFieldErrors({})
      setDetectedSource("legacy")
      setParsedActivationDate(null)
      return
    }

    setDetectedSource(null)
    setParsedActivationDate(null)
    updateField("hashString", text)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const parsed = validateExistingLicenseInputSchema.safeParse(values)
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors
      setFieldErrors({
        hashString: errors.hashString?.[0],
        licenseId: errors.licenseId?.[0],
        ownerName: errors.ownerName?.[0],
        activationDate: errors.activationDate?.[0],
        validityDays: errors.validityDays?.[0],
      })
      setValidationResult(null)
      return
    }

    setFieldErrors({})
    setIsValidating(true)

    try {
      const response = await fetch("/api/license/validate-existing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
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
    setValues(EMPTY_VALUES)
    setFieldErrors({})
    setValidationResult(null)
    setDetectedSource(null)
    setParsedActivationDate(null)
    setReissueResult(null)
    setReissueError(null)
  }

  const handleReissue = async () => {
    const parsed = reissueLicenseInputSchema.safeParse({
      licenseId: values.licenseId,
      ownerName: values.ownerName,
      activationDate: reissueActivationDate,
      validityDays: reissueValidityDays,
      previousActivationDate: parsedActivationDate ?? undefined,
    })
    if (!parsed.success) {
      setReissueResult(null)
      setReissueError(parsed.error.issues[0]?.message ?? "Datos de licencia inválidos")
      return
    }

    setReissueError(null)
    setIsReissuing(true)

    try {
      const response = await fetch("/api/license/reissue", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-license-admin-secret": adminSecret,
        },
        body: JSON.stringify(parsed.data),
      })
      const data = await response.json()

      if (!response.ok) {
        setReissueResult(null)
        setReissueError(data.error ?? "No se pudo reemitir la licencia")
        return
      }

      setReissueResult(data as GeneratedLicense)
      triggerBreach(BREACH_LABELS.reissued)
    } catch {
      setReissueResult(null)
      setReissueError("No se pudo conectar con el servidor de licencias")
    } finally {
      setIsReissuing(false)
    }
  }

  const activateToday = () => {
    if (todayIso) updateField("activationDate", todayIso)
  }

  const addValidityDays = (extraDays: number) => {
    const currentDays = Number(reissueValidityDays)
    const baseDays = Number.isFinite(currentDays) && currentDays > 0 ? currentDays : 0
    updateField("validityDays", String(Math.min(MAX_VALIDITY_DAYS, baseDays + extraDays)))
  }

  return (
    <div className="space-y-6">
      <Card className="surface-elevated">
        <HackerFx />
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" aria-hidden="true" />
            Validar licencia existente
          </CardTitle>
          <CardDescription>
            Compruebe una licencia generada o existente que figura como inválida usando los datos de su fila{" "}
            <code className="rounded bg-background px-1 font-mono text-foreground">lic_info</code>. Puede pegar el
            hash, una clave UPLINK completa, un código manual BITSELL (
            <code className="rounded bg-background px-1 font-mono text-foreground">hash@días</code>) o la sentencia
            SQL de la fila para completar los campos.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <LicenseField
              id="existingHash"
              label="Hash, clave completa, código BITSELL o SQL de lic_info"
              icon={KeyRound}
              hint="Pegue lic_info.string ($2y$10$... o $2b$10$...), la clave UPLINK de 5 partes, el código manual hash@días o el INSERT/UPDATE de lic_info."
              error={fieldErrors.hashString}
            >
              <Textarea
                id="existingHash"
                rows={2}
                placeholder="$2y$10$... (o pegue una clave, un código hash@días o el SQL de lic_info)"
                value={values.hashString}
                onChange={(event) => handleHashChange(event.target.value)}
                spellCheck={false}
                autoComplete="off"
                className="break-all font-mono text-xs"
                aria-invalid={Boolean(fieldErrors.hashString)}
                aria-describedby={fieldErrors.hashString ? "existingHash-error" : "existingHash-hint"}
              />
            </LicenseField>

            {detectedSource === "key" && (
              <p
                role="status"
                className="rounded-md border border-success/40 bg-success/10 p-3 text-sm text-foreground"
              >
                Clave completa detectada: se separó el hash y se completaron los datos. Puede corregir cualquier
                campo antes de validar.
              </p>
            )}

            {detectedSource === "sql" && (
              <p
                role="status"
                className="rounded-md border border-success/40 bg-success/10 p-3 text-sm text-foreground"
              >
                SQL de lic_info detectado: se completaron los cinco campos. Revise los datos antes de validar.
              </p>
            )}

            {detectedSource === "legacy" && (
              <p
                role="status"
                className="rounded-md border border-warning/60 bg-warning/10 p-3 text-sm text-foreground"
              >
                Código manual BITSELL detectado (hash@días): se completaron el hash y los días. Añada la fecha de
                activación, el propietario y el ID con los datos de lic_info; la firma cubre fecha-días-propietario.
              </p>
            )}

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <LicenseField
                id="existingLicenseId"
                label="ID de licencia"
                icon={Hash}
                hint="Campo license_id de lic_info. El ID no forma parte de la firma bcrypt."
                error={fieldErrors.licenseId}
              >
                <Input
                  id="existingLicenseId"
                  placeholder="Ej: 1106198026"
                  autoComplete="off"
                  value={values.licenseId}
                  onChange={(event) => updateField("licenseId", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.licenseId)}
                  aria-describedby={fieldErrors.licenseId ? "existingLicenseId-error" : "existingLicenseId-hint"}
                />
              </LicenseField>

              <LicenseField
                id="existingOwnerName"
                label="Nombre del propietario"
                icon={User}
                hint="Campo owner de lic_info. Debe coincidir exactamente con el firmado."
                error={fieldErrors.ownerName}
              >
                <Input
                  id="existingOwnerName"
                  placeholder="Ej: Nuevo Vista Alegre"
                  autoComplete="off"
                  value={values.ownerName}
                  onChange={(event) => updateField("ownerName", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.ownerName)}
                  aria-describedby={
                    fieldErrors.ownerName ? "existingOwnerName-error" : "existingOwnerName-hint"
                  }
                />
              </LicenseField>

              <LicenseField
                id="existingActivationDate"
                label="Fecha de activación"
                icon={Calendar}
                hint="Campo init de lic_info (formato YYYY-MM-DD)."
                error={fieldErrors.activationDate}
              >
                <Input
                  id="existingActivationDate"
                  type="date"
                  value={values.activationDate}
                  onChange={(event) => updateField("activationDate", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.activationDate)}
                  aria-describedby={
                    fieldErrors.activationDate ? "existingActivationDate-error" : "existingActivationDate-hint"
                  }
                />
              </LicenseField>

              <LicenseField
                id="existingValidityDays"
                label="Días de validez"
                icon={Clock}
                hint={`Campo qty de lic_info (1 a ${MAX_VALIDITY_DAYS.toLocaleString("es-ES")}).`}
                error={fieldErrors.validityDays}
              >
                <Input
                  id="existingValidityDays"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_VALIDITY_DAYS}
                  placeholder="365"
                  value={values.validityDays}
                  onChange={(event) => updateField("validityDays", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.validityDays)}
                  aria-describedby={
                    fieldErrors.validityDays ? "existingValidityDays-error" : "existingValidityDays-hint"
                  }
                />
              </LicenseField>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={handleClear} disabled={isValidating}>
                Limpiar
              </Button>
              <Button type="submit" disabled={isValidating}>
                {isValidating ? "Validando..." : "Validar existente"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <section aria-live="polite" aria-label="Resultado de la validación de la licencia existente">
        {validationResult && <LicenseValidationResult result={validationResult} />}
      </section>

      <Card className="surface-elevated border-primary/30">
        <HackerFx />
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            Reemitir licencia válida sobre la existente
          </CardTitle>
          <CardDescription>
            Genere una firma nueva y válida con el ID de licencia, el propietario, la fecha de activación y los días
            indicados arriba. No necesita que el hash anterior sea válido: el código BITSELL (
            <code className="rounded bg-background px-1 font-mono text-foreground">hash@días</code>) actualiza la
            licencia instalada y el SQL sustituye la fila{" "}
            <code className="rounded bg-background px-1 font-mono text-foreground">lic_info</code>, aplicándose por
            encima de la licencia actual. Si deja la fecha vacía se usa la de hoy y, si deja los días vacíos, 365.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {reissueExpiration ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-border bg-background/60 p-3 text-sm">
              <span className="text-muted-foreground">Con los datos actuales:</span>
              <span className="font-mono text-foreground">{values.licenseId || "Sin ID"}</span>
              <span className="text-foreground">{values.ownerName || "Sin propietario"}</span>
              <span className="text-muted-foreground">
                activa el <span className="font-mono text-foreground">{reissueActivationDate}</span>, vence el{" "}
                <span className="font-mono text-foreground">{reissueExpiration}</span>
              </span>
              {reissueDaysRemaining !== null && (
                <span className="text-foreground">
                  {reissueDaysRemaining < 0
                    ? `vencida hace ${Math.abs(reissueDaysRemaining).toLocaleString("es-ES")} días`
                    : reissueDaysRemaining === 0
                      ? "vence hoy"
                      : `${reissueDaysRemaining.toLocaleString("es-ES")} días restantes`}
                </span>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Complete el ID, el propietario y los días para ver el vencimiento de la licencia reemitida.
            </p>
          )}

          {reissueDaysRemaining !== null && reissueDaysRemaining < 0 && (
            <p role="status" className="rounded-md border border-warning/60 bg-warning/10 p-3 text-sm text-foreground">
              Con esa fecha y esos días la licencia reemitida nacería vencida. Pulse «Activar hoy» o aumente los días
              para que quede vigente.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={activateToday} disabled={!todayIso || isReissuing}>
              Activar hoy
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => addValidityDays(30)} disabled={isReissuing}>
              +30 días
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => addValidityDays(365)} disabled={isReissuing}>
              +365 días
            </Button>
            {parsedActivationDate && (
              <span className="text-xs text-muted-foreground">
                El código BITSELL se firmará sobre la fecha original{" "}
                <span className="font-mono text-foreground">{parsedActivationDate}</span>.
              </span>
            )}
          </div>

          <LicenseField
            id="reissueAdminSecret"
            label="Clave de administrador"
            icon={Lock}
            hint="Necesaria para firmar la licencia. Se envía solo en esta petición y no se guarda."
          >
            <Input
              id="reissueAdminSecret"
              type="password"
              autoComplete="off"
              value={adminSecret}
              onChange={(event) => setAdminSecret(event.target.value)}
            />
          </LicenseField>

          {reissueError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>No se pudo reemitir la licencia</AlertTitle>
              <AlertDescription>{reissueError}</AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end">
            <Button type="button" onClick={handleReissue} disabled={isReissuing}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {isReissuing ? "Generando..." : "Generar licencia válida"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <section aria-live="polite" aria-label="Resultado de la reemisión de la licencia">
        {reissueResult && (
          <GeneratedLicenseResult
            license={reissueResult}
            title="Licencia reemitida"
            description="Aplique el SQL en bd_pos o pegue el código BITSELL para sustituir la licencia existente."
          />
        )}
      </section>
    </div>
  )
}
