import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Crown,
  Database,
  Infinity as InfinityIcon,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Terminal,
} from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { CopyButton } from "@/components/license/copy-button"
import { HackerFx } from "@/components/license/hacker-fx"
import { ScrambleText } from "@/components/hacker/scramble-text"
import type { BitsellUpdateCode, GeneratedLicense } from "@/lib/license-types"

interface GeneratedLicenseResultProps {
  license: GeneratedLicense
  title?: string
  description?: string
}

interface UpdateCodeBlockProps {
  id: string
  heading: string
  code: BitsellUpdateCode
  children: React.ReactNode
}

function UpdateCodeBlock({ id, heading, code, children }: UpdateCodeBlockProps) {
  return (
    <section className="space-y-3" aria-labelledby={id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={id} className="flex items-center gap-2 font-semibold text-foreground">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {heading}
        </h3>
        <CopyButton value={code.code} label="Copiar código" />
      </div>
      <p className="break-all rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground">
        <ScrambleText text={code.code} durationMs={620} />
      </p>
      <div className="space-y-1 text-xs text-muted-foreground">{children}</div>
    </section>
  )
}

function SqlBlock({ license }: { license: GeneratedLicense }) {
  return (
    <section className="space-y-3" aria-labelledby="license-sql-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="license-sql-title" className="flex items-center gap-2 font-semibold text-foreground">
          <Database className="h-4 w-4" aria-hidden="true" />
          SQL para lic_info y lic_code
        </h3>
        <CopyButton value={license.sqlStatement} label="Copiar SQL" />
      </div>
      <pre className="overflow-x-auto rounded-md border border-border bg-background p-4 font-mono text-xs leading-relaxed text-foreground">
        <ScrambleText text={license.sqlStatement} durationMs={720} />
      </pre>
      <p className="text-xs text-muted-foreground">
        Sustituye la licencia existente: actualiza la fila id 1 de lic_info (init, qty, owner, string, license_id) y la
        fila id 1 de lic_code (code). Si las filas no existen, las crea. Después de ejecutarlo, recargue BITSELL e
        inicie sesión de nuevo.
      </p>
    </section>
  )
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
  const effectiveDaysText = license.validityDays.toLocaleString("es-ES")
  const totalDirectDays = bitsellUpdateCode?.validityDays ?? license.validityDays
  // El código directo conserva el init instalado: firma los días de validez más los ya transcurridos desde ese init.
  const elapsedDaysInDirectCode =
    bitsellUpdateCode && !isInfinite ? bitsellUpdateCode.validityDays - license.validityDays : 0
  const directExpirationText = bitsellUpdateCode?.expirationDate ?? license.expirationDate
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
  const hasTwoPaths = Boolean(directKeepsInstalled && bitsellUpdateCode)

  return (
    <Card className={`reveal-result border-success/40 bg-success/5 ${isVip ? "vip-result" : ""}`}>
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
        {hasTwoPaths && bitsellUpdateCode && (
          <div className="space-y-6 rounded-lg border border-warning/60 bg-warning/10 p-4">
            <div className="flex items-start gap-2 text-sm text-foreground" role="status">
              <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div className="space-y-2">
                <p className="font-semibold">Elija UN solo camino y no los mezcle</p>
                <p className="text-xs text-muted-foreground">
                  La licencia nueva tiene una fecha de activación o un propietario distintos de los instalados, así que
                  el SQL cambia el init y el owner de lic_info. BITSELL verifica cada código con el init y el owner que
                  estén en lic_info en ese momento:
                </p>
                <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                  <li>
                    Si ejecuta el SQL y luego pega el código directo, BITSELL responde «La clave de licencia no es válida
                    para este negocio. No se modificó la licencia actual.» porque el init ya cambió.
                  </li>
                  <li>
                    Con la licencia vencida (o vencida hoy) BITSELL cierra la sesión y la pantalla de licencia del login
                    usa un token temporal: si aparece «La sesión ha expirado. Recarga la página e inténtalo de nuevo.»,
                    recargue la página de BITSELL antes de pegar el código o, mejor, aplique el SQL y vuelva a iniciar
                    sesión.
                  </li>
                </ul>
              </div>
            </div>

            <div className="space-y-4 rounded-md border border-primary/40 bg-background/70 p-4">
              <div className="space-y-1">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Database className="h-4 w-4 text-primary" aria-hidden="true" />
                  Camino 1 · Con SQL
                  <span className="rounded-full border border-primary/40 px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-wide text-primary">
                    Recomendado con licencia vencida
                  </span>
                </h3>
                <p className="text-xs text-muted-foreground">
                  Aplica exactamente los datos introducidos (ID {license.licenseId}, fecha {license.activationDate},
                  propietario {license.ownerName}
                  {isInfinite
                    ? ", tiempo infinito"
                    : `, ${effectiveDaysText} días y vencimiento ${license.expirationDate}`}
                  ).
                </p>
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-xs text-muted-foreground">
                <li>Ejecute el SQL de abajo en la base de datos bd_pos.</li>
                <li>Recargue BITSELL e inicie sesión de nuevo: la licencia ya queda activa con estos datos.</li>
                <li>
                  Si BITSELL todavía muestra «Actualizar licencia» (por ejemplo, en la pantalla de licencia vencida),
                  pegue únicamente el código posterior al SQL. No use el código directo después del SQL.
                </li>
              </ol>

              {bitsellUpdateCodeAfterSql && (
                <UpdateCodeBlock
                  id="license-bitsell-after-sql-title"
                  heading="Código válido solo después del SQL"
                  code={bitsellUpdateCodeAfterSql}
                >
                  <p>
                    Firma el init{" "}
                    <span className="font-mono text-foreground">{bitsellUpdateCodeAfterSql.activationDate}</span>,{" "}
                    {bitsellUpdateCodeAfterSql.validityDays.toLocaleString("es-ES")} días y el propietario{" "}
                    <span className="font-medium text-foreground">{bitsellUpdateCodeAfterSql.ownerName}</span>. BITSELL
                    solo lo acepta cuando lic_info ya contiene esos datos, es decir, después de ejecutar el SQL.
                  </p>
                </UpdateCodeBlock>
              )}

              <SqlBlock license={license} />
            </div>

            <div className="space-y-4 rounded-md border border-border bg-background/70 p-4">
              <div className="space-y-1">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Camino 2 · Sin ejecutar SQL
                  <span className="rounded-full border border-border px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-wide text-muted-foreground">
                    Conserva init, owner e ID instalados
                  </span>
                </h3>
                <p className="text-xs text-muted-foreground">
                  Sirve solo si NO aplica el SQL. BITSELL conserva la fecha de activación, el propietario y el ID
                  instalados y solo actualiza días y firma; la licencia mantiene los mismos{" "}
                  {isInfinite ? "días de tiempo infinito" : `${effectiveDaysText} días de validez y el mismo vencimiento (${directExpirationText})`}
                  .
                </p>
              </div>

              <UpdateCodeBlock
                id="license-bitsell-title"
                heading="Código directo para «Actualizar licencia»"
                code={bitsellUpdateCode}
              >
                <p>
                  <span className="font-medium text-foreground">
                    {isInfinite
                      ? "La licencia conserva el tiempo infinito."
                      : `La licencia vale ${effectiveDaysText} días y vence el ${directExpirationText}.`}
                  </span>{" "}
                  Péguelo en «Actualizar licencia» de BITSELL. Comprueba{" "}
                  <span className="font-mono text-foreground">
                    password_verify(init + &apos;-&apos; + días + &apos;-&apos; + owner)
                  </span>{" "}
                  contra la lic_info instalada: firma el init{" "}
                  <span className="font-mono text-foreground">{bitsellUpdateCode.activationDate}</span> y el
                  propietario <span className="font-medium text-foreground">{bitsellUpdateCode.ownerName}</span> con{" "}
                  {bitsellUpdateCode.validityDays.toLocaleString("es-ES")} días totales desde ese init.
                  {elapsedDaysInDirectCode > 0 && (
                    <>
                      {" "}
                      Esos {totalDirectDays.toLocaleString("es-ES")} días son los {effectiveDaysText} días de validez más{" "}
                      {elapsedDaysInDirectCode.toLocaleString("es-ES")} días ya transcurridos desde el init instalado (
                      {bitsellUpdateCode.activationDate}
                      ); BITSELL los cuenta desde esa fecha, así que el vencimiento queda igual que en la licencia
                      nueva.
                    </>
                  )}
                </p>
                <p className="flex items-start gap-1.5 rounded border border-destructive/40 bg-destructive/10 p-2 text-foreground">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden="true" />
                  <span>
                    No lo use si ya ejecutó el SQL: BITSELL respondería «La clave de licencia no es válida para este
                    negocio». Tampoco pegue la clave de 5 partes en «Actualizar licencia».
                  </span>
                </p>
                <p>
                  Si la licencia instalada está vencida o vence hoy, recargue primero la página de BITSELL para renovar
                  el token de la pantalla de licencia; si aparece «La sesión ha expirado. Recarga la página e inténtalo de
                  nuevo.», recargue y repita.
                </p>
              </UpdateCodeBlock>
            </div>
          </div>
        )}

        {!hasTwoPaths && bitsellUpdateCode && (
          <UpdateCodeBlock
            id="license-bitsell-title"
            heading="Código para «Actualizar licencia» (BITSELL)"
            code={bitsellUpdateCode}
          >
            <p>
              <span className="font-medium text-foreground">
                {isInfinite
                  ? "La licencia conserva el tiempo infinito."
                  : `La licencia vale ${effectiveDaysText} días y vence el ${directExpirationText}.`}
              </span>{" "}
              Péguelo en la opción <span className="font-medium text-foreground">Actualizar licencia</span> del sistema
              BITSELL. BITSELL comprueba{" "}
              <span className="font-mono text-foreground">password_verify(init + &apos;-&apos; + días + &apos;-&apos; + owner)</span>{" "}
              contra su lic_info instalada: este código firma el init{" "}
              <span className="font-mono text-foreground">{bitsellUpdateCode.activationDate}</span> y el propietario{" "}
              <span className="font-medium text-foreground">{bitsellUpdateCode.ownerName}</span> con{" "}
              {bitsellUpdateCode.validityDays.toLocaleString("es-ES")} días totales desde esa fecha, así que la
              actualización se aplica sin error.
              {elapsedDaysInDirectCode > 0 && (
                <>
                  {" "}
                  Esos {totalDirectDays.toLocaleString("es-ES")} días son los {effectiveDaysText} días de validez más{" "}
                  {elapsedDaysInDirectCode.toLocaleString("es-ES")} días ya transcurridos desde el init instalado (
                  {bitsellUpdateCode.activationDate}).
                </>
              )}
              {afterSqlMatchesDirect &&
                " Sirve igualmente después de aplicar el SQL, porque la licencia instalada ya tiene la misma fecha de activación y el mismo propietario que la nueva."}
            </p>
            <p>
              No pegue la clave UPLINK de 5 partes en «Actualizar licencia»: BITSELL espera solo{" "}
              <span className="font-mono text-foreground">hash@días</span>. Si la licencia instalada está vencida o vence
              hoy, BITSELL cierra la sesión: recargue su página antes de pegar el código y, si aparece «La sesión ha
              expirado. Recarga la página e inténtalo de nuevo.», recargue y repita.
            </p>
          </UpdateCodeBlock>
        )}

        {!hasTwoPaths && bitsellUpdateCodeAfterSql && !afterSqlMatchesDirect && (
          <UpdateCodeBlock
            id="license-bitsell-after-sql-title"
            heading={
              bitsellUpdateCode
                ? "Código para «Actualizar licencia» tras aplicar el SQL"
                : "Código para «Actualizar licencia» (solo después del SQL)"
            }
            code={bitsellUpdateCodeAfterSql}
          >
            <p>
              Firma el init <span className="font-mono text-foreground">{bitsellUpdateCodeAfterSql.activationDate}</span>,{" "}
              {bitsellUpdateCodeAfterSql.validityDays.toLocaleString("es-ES")} días y el propietario{" "}
              <span className="font-medium text-foreground">{bitsellUpdateCodeAfterSql.ownerName}</span>. BITSELL solo
              lo acepta cuando lic_info ya contiene esos datos, es decir, después de ejecutar el SQL de abajo.
              {!bitsellUpdateCode &&
                " Si va a actualizar sin ejecutar el SQL, indique la fecha de activación y el propietario instalados para obtener el código directo."}
            </p>
          </UpdateCodeBlock>
        )}

        {directUpdateIssue && (
          <div
            className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground"
            role="status"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            <p>
              <span className="font-semibold">Código directo no disponible.</span> {directUpdateIssue}
            </p>
          </div>
        )}

        {!hasTwoPaths && <SqlBlock license={license} />}

        <section className="space-y-3" aria-labelledby="license-key-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="license-key-title" className="flex items-center gap-2 font-semibold text-foreground">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              Clave de licencia (instalación UPLINK)
            </h3>
            <CopyButton value={license.fullLicenseKey} label="Copiar clave" />
          </div>
          <p className="break-all rounded-md border border-border bg-background p-3 font-mono text-sm text-foreground">
            <ScrambleText text={license.fullLicenseKey} durationMs={640} />
          </p>
          <p className="text-xs text-muted-foreground">
            Formato de 5 partes: hash@id@fecha@días@propietario. Úsela en la activación manual del instalador, no en
            «Actualizar licencia», que espera el código de dos partes <span className="font-mono">hash@días</span>: si
            pega esta clave en «Actualizar licencia», BITSELL la rechaza con «La clave de licencia no es válida para este
            negocio».
          </p>
        </section>

        <div
          className="flex items-start gap-2 rounded-md border border-success/40 bg-success/10 p-3 text-sm text-foreground"
          role="status"
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
          <p>
            <span className="font-semibold">Verificada.</span> {verification.message}
            {verification.isPending && " (todavía no activa)."}
            {!isInfinite &&
              !verification.isPending &&
              verification.daysRemaining !== license.validityDays &&
              ` Los ${effectiveDaysText} días de validez se cuentan desde la fecha de activación (${license.activationDate}); contados desde hoy quedan ${verification.daysRemaining.toLocaleString("es-ES")}.`}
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
      </CardContent>
    </Card>
  )
}
