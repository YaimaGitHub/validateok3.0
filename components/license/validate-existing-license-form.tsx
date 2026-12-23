"use client"

import { useState, type FormEvent } from "react"
import { Calendar, Clock, Database, Hash, KeyRound, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { LicenseField } from "@/components/license/license-field"
import { LicenseValidationResult } from "@/components/license/license-validation-result"
import {
  MAX_VALIDITY_DAYS,
  parseLicenseKey,
  validateExistingLicenseInputSchema,
  type ValidationResult,
} from "@/lib/license-types"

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

export function ValidateExistingLicenseForm() {
  const [values, setValues] = useState<ExistingLicenseValues>(EMPTY_VALUES)
  const [fieldErrors, setFieldErrors] = useState<ExistingLicenseErrors>({})
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null)
  const [isValidating, setIsValidating] = useState(false)
  const [isFullKeyDetected, setIsFullKeyDetected] = useState(false)

  const updateField = (field: ExistingLicenseField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handleHashChange = (text: string) => {
    const parsedKey = text.trim().includes("@") ? parseLicenseKey(text) : null
    if (parsedKey) {
      setValues({
        hashString: parsedKey.hashString,
        licenseId: parsedKey.licenseId,
        ownerName: parsedKey.ownerName,
        activationDate: parsedKey.activationDate,
        validityDays: String(parsedKey.validityDays),
      })
      setFieldErrors({})
      setIsFullKeyDetected(true)
      return
    }

    setIsFullKeyDetected(false)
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
      setValidationResult((await response.json()) as ValidationResult)
    } catch {
      setValidationResult({
        isValid: false,
        message: "No se pudo conectar con el servidor de licencias",
      })
    } finally {
      setIsValidating(false)
    }
  }

  const handleClear = () => {
    setValues(EMPTY_VALUES)
    setFieldErrors({})
    setValidationResult(null)
    setIsFullKeyDetected(false)
  }

  return (
    <div className="space-y-6">
      <Card className="surface-elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" aria-hidden="true" />
            Validar licencia existente
          </CardTitle>
          <CardDescription>
            Compruebe una licencia generada o existente que figura como inválida usando los datos de su fila{" "}
            <code className="rounded bg-background px-1 font-mono text-foreground">lic_info</code>: hash, ID,
            propietario, fecha de activación y días de validez.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <LicenseField
              id="existingHash"
              label="Hash bcrypt o clave completa"
              icon={KeyRound}
              hint="Pegue el hash de lic_info.string (como $2y$10$...) o la clave completa de 5 partes para rellenar los campos."
              error={fieldErrors.hashString}
            >
              <Textarea
                id="existingHash"
                rows={2}
                placeholder="$2y$10$..."
                value={values.hashString}
                onChange={(event) => handleHashChange(event.target.value)}
                spellCheck={false}
                autoComplete="off"
                className="break-all font-mono text-xs"
                aria-invalid={Boolean(fieldErrors.hashString)}
                aria-describedby={fieldErrors.hashString ? "existingHash-error" : "existingHash-hint"}
              />
            </LicenseField>

            {isFullKeyDetected && (
              <p
                role="status"
                className="rounded-md border border-success/40 bg-success/10 p-3 text-sm text-foreground"
              >
                Clave completa detectada: se separó el hash y se completaron los datos. Puede corregir cualquier
                campo antes de validar.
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
    </div>
  )
}
