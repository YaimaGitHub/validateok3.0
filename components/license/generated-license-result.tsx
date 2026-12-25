import {
  AlertCircle,
  CheckCircle2,
  Crown,
  Database,
  Infinity as InfinityIcon,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { CopyButton } from "@/components/license/copy-button"
import { HackerFx } from "@/components/license/hacker-fx"
import type { GeneratedLicense } from "@/lib/license-types"

interface GeneratedLicenseResultProps {
  license: GeneratedLicense
  title?: string
  description?: string
}

export function GeneratedLicenseResult({
  license,
  title = "Licencia generada",
  description = "Entregue la clave al cliente y ejecute el SQL en la base de datos bd_pos.",
}: GeneratedLicenseResultProps) {
  const isVip = license.kind === "vip"
  const isInfinite = license.isInfinite
  const details = [
    { label: "ID de licencia", value: license.licenseId, mono: true },
    { label: "Propietario", value: license.ownerName, mono: false },
    { label: "Fecha de activación", value: license.activationDate, mono: true },
    {
      label: "Días de validez",
      value: isInfinite
        ? `Tiempo infinito (${license.validityDays.toLocaleString("es-ES")} días)`
        : `${license.validityDays.toLocaleString("es-ES")} días`,
      mono: isInfinite,
    },
    {
      label: "Vencimiento",
      value: isInfinite ? `${license.expirationDate} · sin vencimiento` : license.expirationDate,
      mono: true,
    },
  ]
  const { renewal, verification, bitsellUpdateCode, bitsellUpdateCodeAfterSql, directUpdateIssue } = license
  const afterSqlMatchesDirect = Boolean(
    bitsellUpdateCode &&
      bitsellUpdateCodeAfterSql &&
      bitsellUpdateCode.activationDate === bitsellUpdateCodeAfterSql.activationDate &&
      bitsellUpdateCode.validityDays === bitsellUpdateCodeAfterSql.validityDays &&
      bitsellUpdateCode.ownerName === bitsellUpdateCodeAfterSql.ownerName
  )
  const directKeepsInstalled = Boolean(
    bitsellUpdateCode &&
      (bitsellUpdateCode.activationDate !== license.activationDate ||
        bitsellUpdateCode.ownerName !== license.ownerName)
  )

  return (
    <Card
      className={`reveal-result border-success/40 bg-success/5 ${isVip ? "vip-result" : ""}`}
    >
      <HackerFx />
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            {isVip ? (
              <Crown className="h-5 w-5 text-primary" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
            )}
            {title}
          </CardTitle>
          {isVip && (
            <span className="vip-badge">
              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              {isInfinite ? "VIP · Tiempo infinito" : "VIP"}
            </span>
          )}
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {bitsellUpdateCode && (
          <section className="space-y-3" aria-labelledby="license-bitsell-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="license-bitsell-title" className="flex items-center gap-2 font-semibold text-foreground">
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Código para «Actualizar licencia» (BITSELL)
              </h3>
              <CopyButton value={bitsellUpdateCode.code} label="Copiar código" />
            </div>
            <p className="break-all rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground">
              {bitsellUpdateCode.code}
            </p>
            <p className="text-xs text-muted-foreground">
              Péguelo en la opción <span className="font-medium text-foreground">Actualizar licencia</span> del
              sistema BITSELL. BITSELL comprueba{" "}
              <span className="font-mono text-foreground">password_verify(init + &apos;-&apos; + días + &apos;-&apos; + owner)</span>{" "}
              contra su lic_info instalada: este código firma el init{" "}
              <span className="font-mono text-foreground">{bitsellUpdateCode.activationDate}</span>,{" "}
              {bitsellUpdateCode.validityDays.toLocaleString("es-ES")} días totales desde esa fecha y el propietario{" "}
              <span className="font-medium text-foreground">{bitsellUpdateCode.ownerName}</span> (vence el{" "}
              {bitsellUpdateCode.expirationDate}), así que la actualización se aplica sin error.
              {afterSqlMatchesDirect && " Sirve igualmente después de aplicar el SQL."}
              {directKeepsInstalled &&
                ` Conserva la fecha de activación, el propietario y el ID instalados (BITSELL solo guarda qty y string); para aplicar la fecha ${license.activationDate} y el propietario ${license.ownerName}, ejecute el SQL.`}
            </p>
          </section>
        )}

        {bitsellUpdateCodeAfterSql && !afterSqlMatchesDirect && (
          <section className="space-y-3" aria-labelledby="license-bitsell-after-sql-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3
                id="license-bitsell-after-sql-title"
                className="flex items-center gap-2 font-semibold text-foreground"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {bitsellUpdateCode
                  ? "Código para «Actualizar licencia» tras aplicar el SQL"
                  : "Código para «Actualizar licencia» (solo después del SQL)"}
              </h3>
              <CopyButton value={bitsellUpdateCodeAfterSql.code} label="Copiar código" />
            </div>
            <p className="break-all rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground">
              {bitsellUpdateCodeAfterSql.code}
            </p>
            <p className="text-xs text-muted-foreground">
              Firma el init <span className="font-mono text-foreground">{bitsellUpdateCodeAfterSql.activationDate}</span>,{" "}
              {bitsellUpdateCodeAfterSql.validityDays.toLocaleString("es-ES")} días y el propietario{" "}
              <span className="font-medium text-foreground">{bitsellUpdateCodeAfterSql.ownerName}</span>. BITSELL
              solo lo acepta cuando lic_info ya contiene esos datos, es decir, después de ejecutar el SQL de abajo.
              {!bitsellUpdateCode &&
                " Si va a actualizar sin ejecutar el SQL, indique la fecha de activación y el propietario instalados para obtener el código directo."}
            </p>
          </section>
        )}

        {directUpdateIssue && (
          <div
            className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground"
            role="status"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            <p>
              <span className="font-semibold">Código directo no disponible.</span> {directUpdateIssue}
            </p>
          </div>
        )}

        <section className="space-y-3" aria-labelledby="license-key-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="license-key-title" className="flex items-center gap-2 font-semibold text-foreground">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Clave de licencia (instalación UPLINK)
            </h3>
            <CopyButton value={license.fullLicenseKey} label="Copiar clave" />
          </div>
          <p className="break-all rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground">
            {license.fullLicenseKey}
          </p>
          <p className="text-xs text-muted-foreground">
            Formato de 5 partes: hash@id@fecha@días@propietario. Úsela en la activación manual del instalador, no en
            «Actualizar licencia», que espera el código de dos partes.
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

        {isInfinite && (
          <div className="flex items-start gap-2 rounded-md border border-primary/40 bg-primary/10 p-3 text-sm text-foreground">
            <InfinityIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              <span className="font-semibold">Tiempo infinito.</span> La licencia se firma con{" "}
              {license.validityDays.toLocaleString("es-ES")} días (qty), el valor que UPLINK usa para una licencia sin
              vencimiento: no caduca y sigue validando en «Validar licencia» y «Validar existente».
            </p>
          </div>
        )}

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
              SQL para lic_info y lic_code
            </h3>
            <CopyButton value={license.sqlStatement} label="Copiar SQL" />
          </div>
          <pre className="overflow-x-auto rounded-md border border-border bg-background p-4 font-mono text-xs leading-relaxed text-foreground">
            {license.sqlStatement}
          </pre>
          <p className="text-xs text-muted-foreground">
            Sustituye la licencia existente: actualiza la fila id 1 de lic_info (init, qty, owner, string, license_id)
            y la fila id 1 de lic_code (code). Si las filas no existen, las crea.
          </p>
        </section>
      </CardContent>
    </Card>
  )
}
