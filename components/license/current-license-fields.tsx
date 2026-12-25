"use client"

import { useRef, useState } from "react"
import { AlertCircle, Calendar, CheckCircle2, RefreshCw, User } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { LicenseField } from "@/components/license/license-field"
import {
  parseLicInfoSql,
  parseLicenseKey,
  type ParsedLicenseKey,
  type ValidationResult,
} from "@/lib/license-types"

interface CurrentLicenseFieldsProps {
  idPrefix: string
  source: string
  activationDate: string
  ownerName: string
  onSourceChange: (value: string) => void
  onActivationDateChange: (value: string) => void
  onOwnerNameChange: (value: string) => void
  onParsed?: (parsed: ParsedLicenseKey) => void
  errors?: { activationDate?: string; ownerName?: string }
  required?: boolean
  title?: string
  description?: string
}

type VerificationState =
  | { status: "checking" }
  | { status: "done"; result: ValidationResult }
  | { status: "error"; message: string }
  | null

const LIFECYCLE_WARNING: Record<string, string> = {
  expired:
    "BITSELL cierra la sesión cuando la licencia está vencida y su pantalla de licencia del login usa un token temporal: recargue la página de BITSELL antes de pegar el código. El camino recomendado es aplicar el SQL y volver a iniciar sesión.",
  expires_today:
    "BITSELL ya considera vencida una licencia que vence hoy (0 días restantes), así que también cerrará la sesión: recargue BITSELL antes de pegar el código o aplique el SQL.",
  expiring:
    "La licencia instalada está por vencer: el código directo debe firmarse con este init y este owner exactos.",
}

/**
 * Datos de la fila lic_info que ya está instalada en el negocio. BITSELL verifica el código de
 * «Actualizar licencia» con password_verify(init . '-' . días . '-' . owner) usando estos valores,
 * así que el código directo debe firmarse con ellos y no con los de la licencia nueva.
 */
export function CurrentLicenseFields({
  idPrefix,
  source,
  activationDate,
  ownerName,
  onSourceChange,
  onActivationDateChange,
  onOwnerNameChange,
  onParsed,
  errors,
  required = false,
  title = "Licencia instalada en el negocio (lic_info)",
  description = "Copia el init y el owner de la fila id 1 de lic_info del negocio, o pega su clave actual o su SQL para autocompletarlos y comprobar su firma.",
}: CurrentLicenseFieldsProps) {
  const sourceId = `${idPrefix}CurrentSource`
  const activationId = `${idPrefix}CurrentActivationDate`
  const ownerId = `${idPrefix}CurrentOwnerName`
  const [verification, setVerification] = useState<VerificationState>(null)
  const requestIdRef = useRef(0)

  const verifyParsed = async (parsed: ParsedLicenseKey, requestId: number) => {
    setVerification({ status: "checking" })
    try {
      const response = await fetch("/api/license/validate-existing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      })
      const data = (await response.json()) as ValidationResult
      if (requestIdRef.current !== requestId) return
      setVerification({ status: "done", result: data })
    } catch {
      if (requestIdRef.current !== requestId) return
      setVerification({ status: "error", message: "No se pudo comprobar la licencia pegada." })
    }
  }

  const handleSourceChange = (text: string) => {
    onSourceChange(text)

    const requestId = requestIdRef.current + 1
    requestIdRef.current = requestId

    const trimmed = text.trim()
    const sqlRow = /(?:insert\s+(?:ignore\s+)?into|update\s+)/i.test(trimmed) ? parseLicInfoSql(trimmed) : null
    const parsed = sqlRow ?? (trimmed.includes("@") ? parseLicenseKey(trimmed) : null)
    if (!parsed) {
      setVerification(null)
      return
    }

    onActivationDateChange(parsed.activationDate)
    onOwnerNameChange(parsed.ownerName)
    onParsed?.(parsed)
    void verifyParsed(parsed, requestId)
  }

  const handleActivationDateChange = (value: string) => {
    requestIdRef.current += 1
    setVerification(null)
    onActivationDateChange(value)
  }

  const handleOwnerNameChange = (value: string) => {
    requestIdRef.current += 1
    setVerification(null)
    onOwnerNameChange(value)
  }

  return (
    <section className="space-y-4 rounded-lg border border-dashed border-border p-4" aria-labelledby={`${idPrefix}-current-title`}>
      <div>
        <h3 id={`${idPrefix}-current-title`} className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {title}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Valores exactos:{" "}
          <code className="rounded bg-background px-1 font-mono text-foreground">
            SELECT init, owner FROM lic_info WHERE id = 1;
          </code>{" "}
          Si aplicó un SQL antes, el init, el owner y el ID ya cambiaron a los de ese SQL.
        </p>
      </div>

      <LicenseField
        id={sourceId}
        label="Clave actual o SQL de lic_info (autocompleta y verifica)"
        icon={RefreshCw}
        hint="Pegue la clave UPLINK de 5 partes del negocio o el INSERT/UPDATE de su lic_info; se rellenan la fecha y el propietario instalados y se comprueba si su firma coincide."
      >
        <Textarea
          id={sourceId}
          rows={2}
          spellCheck={false}
          autoComplete="off"
          className="font-mono text-xs"
          placeholder="$2y$10$...@1761061081@2025-10-21@360000@Any  ·  o  INSERT INTO lic_info ..."
          value={source}
          onChange={(event) => handleSourceChange(event.target.value)}
        />
      </LicenseField>

      {verification?.status === "checking" && (
        <p className="text-xs text-muted-foreground" role="status" aria-live="polite">
          Comprobando la firma de la licencia pegada...
        </p>
      )}

      {verification?.status === "error" && (
        <p className="text-xs text-destructive" role="status">
          {verification.message}
        </p>
      )}

      {verification?.status === "done" && verification.result.isValid && (
        <div
          className="flex items-start gap-2 rounded-md border border-success/40 bg-success/10 p-3 text-xs text-foreground"
          role="status"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <div className="space-y-1">
            <p>
              <span className="font-semibold">Firma comprobada con estos datos.</span> {verification.result.message}.
            </p>
            {verification.result.state && LIFECYCLE_WARNING[verification.result.state] && (
              <p className="text-muted-foreground">{LIFECYCLE_WARNING[verification.result.state]}</p>
            )}
          </div>
        </div>
      )}

      {verification?.status === "done" && !verification.result.isValid && (
        <div
          className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-foreground"
          role="status"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
          <div className="space-y-1">
            <p>
              <span className="font-semibold">El hash pegado no coincide con estos datos.</span>{" "}
              {verification.result.message}
            </p>
            <p className="text-muted-foreground">
              Si generó el código con estos valores, BITSELL lo rechazará con «La clave de licencia no es válida para
              este negocio». Copie el init y el owner actuales directamente de la fila id 1 de lic_info o pegue el SQL
              actual de lic_info.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <LicenseField
          id={activationId}
          label="Fecha de activación instalada (init)"
          icon={Calendar}
          hint={`Valor actual de lic_info.init, no la fecha nueva de la licencia.${required ? " Obligatorio." : ""}`}
          error={errors?.activationDate}
        >
          <Input
            id={activationId}
            type="date"
            value={activationDate}
            onChange={(event) => handleActivationDateChange(event.target.value)}
            aria-required={required}
            aria-invalid={Boolean(errors?.activationDate)}
            aria-describedby={errors?.activationDate ? `${activationId}-error` : `${activationId}-hint`}
          />
        </LicenseField>

        <LicenseField
          id={ownerId}
          label="Propietario instalado (owner)"
          icon={User}
          hint={`Valor actual de lic_info.owner; la firma usa exactamente este texto.${required ? " Obligatorio." : ""}`}
          error={errors?.ownerName}
        >
          <Input
            id={ownerId}
            placeholder="Ej: Any"
            autoComplete="off"
            value={ownerName}
            onChange={(event) => handleOwnerNameChange(event.target.value)}
            aria-required={required}
            aria-invalid={Boolean(errors?.ownerName)}
            aria-describedby={errors?.ownerName ? `${ownerId}-error` : `${ownerId}-hint`}
          />
        </LicenseField>
      </div>
    </section>
  )
}
