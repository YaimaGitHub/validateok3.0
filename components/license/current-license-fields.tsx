"use client"

import { Calendar, RefreshCw, User } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { LicenseField } from "@/components/license/license-field"
import { parseLicInfoSql, parseLicenseKey } from "@/lib/license-types"

interface CurrentLicenseFieldsProps {
  idPrefix: string
  source: string
  activationDate: string
  ownerName: string
  onSourceChange: (value: string) => void
  onActivationDateChange: (value: string) => void
  onOwnerNameChange: (value: string) => void
  errors?: { activationDate?: string; ownerName?: string }
  required?: boolean
  title?: string
  description?: string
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
  errors,
  required = false,
  title = "Licencia instalada en el negocio (lic_info)",
  description = "Copia el init y el owner de la fila id 1 de lic_info del negocio, o pega su clave actual o su SQL para autocompletarlos.",
}: CurrentLicenseFieldsProps) {
  const sourceId = `${idPrefix}CurrentSource`
  const activationId = `${idPrefix}CurrentActivationDate`
  const ownerId = `${idPrefix}CurrentOwnerName`

  const handleSourceChange = (text: string) => {
    onSourceChange(text)

    const trimmed = text.trim()
    const sqlRow = /(?:insert\s+(?:ignore\s+)?into|update\s+)/i.test(trimmed) ? parseLicInfoSql(trimmed) : null
    const parsed = sqlRow ?? (trimmed.includes("@") ? parseLicenseKey(trimmed) : null)
    if (!parsed) return

    onActivationDateChange(parsed.activationDate)
    onOwnerNameChange(parsed.ownerName)
  }

  return (
    <section className="space-y-4 rounded-lg border border-dashed border-border p-4" aria-labelledby={`${idPrefix}-current-title`}>
      <div>
        <h3 id={`${idPrefix}-current-title`} className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {title}
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>

      <LicenseField
        id={sourceId}
        label="Clave actual o SQL de lic_info (autocompleta)"
        icon={RefreshCw}
        hint="Pegue la clave UPLINK de 5 partes del negocio o el INSERT/UPDATE de su lic_info; se rellenan la fecha y el propietario instalados."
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
            onChange={(event) => onActivationDateChange(event.target.value)}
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
            onChange={(event) => onOwnerNameChange(event.target.value)}
            aria-required={required}
            aria-invalid={Boolean(errors?.ownerName)}
            aria-describedby={errors?.ownerName ? `${ownerId}-error` : `${ownerId}-hint`}
          />
        </LicenseField>
      </div>
    </section>
  )
}
