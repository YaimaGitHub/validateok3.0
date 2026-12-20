import { CheckCircle2, Database, KeyRound, RefreshCw, ShieldCheck } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { CopyButton } from "@/components/license/copy-button"
import type { GeneratedLicense } from "@/lib/license-types"

interface GeneratedLicenseResultProps {
  license: GeneratedLicense
}

export function GeneratedLicenseResult({ license }: GeneratedLicenseResultProps) {
  const details = [
    { label: "ID de licencia", value: license.licenseId, mono: true },
    { label: "Propietario", value: license.ownerName, mono: false },
    { label: "Fecha de activación", value: license.activationDate, mono: true },
    { label: "Días de validez", value: `${license.validityDays.toLocaleString("es-ES")} días`, mono: false },
    { label: "Vencimiento", value: license.expirationDate, mono: true },
  ]
  const { renewal, verification } = license

  return (
    <Card className="surface-elevated reveal-result border-success/40 bg-success/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
          Licencia generada
        </CardTitle>
        <CardDescription>
          Entregue la clave al cliente y ejecute el SQL en la base de datos bd_pos.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <section className="space-y-3" aria-labelledby="license-key-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="license-key-title" className="flex items-center gap-2 font-semibold text-foreground">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Clave de licencia
            </h3>
            <CopyButton value={license.fullLicenseKey} label="Copiar clave" />
          </div>
          <p className="break-all rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground">
            {license.fullLicenseKey}
          </p>
        </section>

        <div
          className="flex items-start gap-2 rounded-md border border-success/40 bg-success/10 p-3 text-sm text-foreground"
          role="status"
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <p>
            <span className="font-semibold">Verificada.</span> {verification.message}
            {verification.isPending && " (todavía no activa)"}.
          </p>
        </div>

        {renewal && (
          <div className="flex items-start gap-2 rounded-md border border-border bg-background/60 p-3 text-sm text-foreground">
            <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              Sustituye a la licencia <span className="font-mono">{renewal.previousLicenseId}</span>, que vencía el{" "}
              {renewal.previousExpirationDate}.{" "}
              {renewal.carriedDays > 0
                ? `Se sumaron ${renewal.carriedDays.toLocaleString("es-ES")} días restantes a los ${renewal.requestedDays.toLocaleString("es-ES")} pedidos.`
                : "No se suman días de la licencia anterior."}{" "}
              La licencia anterior deja de aplicarse en cuanto se ejecuta el SQL.
            </p>
          </div>
        )}

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {details.map((detail) => (
            <div key={detail.label} className="space-y-1">
              <dt className="text-xs text-muted-foreground">{detail.label}</dt>
              <dd className={detail.mono ? "font-mono text-sm text-foreground" : "text-sm text-foreground"}>
                {detail.value}
              </dd>
            </div>
          ))}
        </dl>

        <Separator />

        <section className="space-y-3" aria-labelledby="license-sql-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="license-sql-title" className="flex items-center gap-2 font-semibold text-foreground">
              <Database className="h-4 w-4" aria-hidden="true" />
              SQL para lic_info
            </h3>
            <CopyButton value={license.sqlStatement} label="Copiar SQL" />
          </div>
          <pre className="overflow-x-auto rounded-md border border-border bg-background p-4 font-mono text-xs leading-relaxed text-foreground">
            {license.sqlStatement}
          </pre>
          <p className="text-xs text-muted-foreground">
            Sustituye la fila id 1 de lic_info. Si la fila no existe, la sentencia la crea.
          </p>
        </section>
      </CardContent>
    </Card>
  )
}
