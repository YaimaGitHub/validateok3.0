import { AlertCircle, CheckCircle2, Clock, type LucideIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { HackerFx } from "@/components/license/hacker-fx"
import type { ValidationResult } from "@/lib/license-types"

type LicenseStatus = "active" | "pending" | "expired" | "invalid"

interface StatusStyle {
  title: string
  badgeLabel: string
  badgeVariant: "default" | "secondary" | "destructive"
  badgeClassName: string
  icon: LucideIcon
  iconClassName: string
  cardClassName: string
}

const STATUS_STYLES: Record<LicenseStatus, StatusStyle> = {
  active: {
    title: "Licencia válida",
    badgeLabel: "Activa",
    badgeVariant: "default",
    badgeClassName: "bg-success text-success-foreground hover:bg-success",
    icon: CheckCircle2,
    iconClassName: "text-success",
    cardClassName: "border-success/40 bg-success/5",
  },
  pending: {
    title: "Licencia pendiente de activación",
    badgeLabel: "Pendiente",
    badgeVariant: "secondary",
    badgeClassName: "",
    icon: Clock,
    iconClassName: "text-muted-foreground",
    cardClassName: "border-border bg-muted/40",
  },
  expired: {
    title: "Licencia expirada",
    badgeLabel: "Expirada",
    badgeVariant: "default",
    badgeClassName: "bg-warning text-warning-foreground hover:bg-warning",
    icon: AlertCircle,
    iconClassName: "text-foreground",
    cardClassName: "border-warning/60 bg-warning/10",
  },
  invalid: {
    title: "Licencia inválida",
    badgeLabel: "Inválida",
    badgeVariant: "destructive",
    badgeClassName: "",
    icon: AlertCircle,
    iconClassName: "text-destructive",
    cardClassName: "border-destructive/40 bg-destructive/5",
  },
}

function getLicenseStatus(result: ValidationResult): LicenseStatus {
  if (!result.isValid) return "invalid"
  if (result.isPending) return "pending"
  if (result.isExpired) return "expired"
  return "active"
}

interface LicenseValidationResultProps {
  result: ValidationResult
}

export function LicenseValidationResult({ result }: LicenseValidationResultProps) {
  const status = getLicenseStatus(result)
  const style = STATUS_STYLES[status]
  const StatusIcon = style.icon
  const parsed = result.parsedData
  const hashMatch = parsed ? /^\$2([aby])\$(\d{2})\$/.exec(parsed.hashString) : null
  const isExpiringSoon = result.isValid && (result.state === "expiring" || result.state === "expires_today")

  const details: { label: string; value: string; mono: boolean }[] = []
  if (parsed) {
    details.push(
      { label: "ID de licencia", value: parsed.licenseId, mono: true },
      { label: "Propietario", value: parsed.ownerName, mono: false },
      { label: "Fecha de activación", value: parsed.activationDate, mono: true },
      { label: "Días de validez", value: `${parsed.validityDays.toLocaleString("es-ES")} días`, mono: false }
    )
    if (hashMatch) {
      const [, version, cost] = hashMatch
      const origin =
        version === "y" ? "PHP password_hash / BITSELL" : version === "b" ? "bcryptjs / UPLINK" : "bcrypt clásico"
      details.push({ label: "Firma bcrypt", value: `$2${version}$${cost} · ${origin}`, mono: false })
    }
  }
  if (result.expirationDate) {
    details.push({ label: "Fecha de expiración", value: result.expirationDate, mono: true })
  }
  if (result.isValid && !result.isPending && result.daysRemaining !== undefined) {
    details.push(
      result.isExpired
        ? { label: "Días vencidos", value: String(Math.abs(result.daysRemaining)), mono: false }
        : { label: "Días restantes", value: String(result.daysRemaining), mono: false }
    )
  }

  return (
    <Card className={`reveal-result surface-elevated ${style.cardClassName}`} data-status={status}>
      <HackerFx />
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <StatusIcon className={`h-5 w-5 ${style.iconClassName}`} aria-hidden="true" />
          {style.title}
        </CardTitle>
        <Badge variant={style.badgeVariant} className={style.badgeClassName}>
          {style.badgeLabel}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        <p className="text-sm font-medium text-foreground">{result.message}</p>

        {isExpiringSoon && (
          <p role="status" className="rounded-md border border-warning/60 bg-warning/10 p-3 text-sm text-foreground">
            {result.state === "expires_today"
              ? "Atención: la licencia vence hoy."
              : `Atención: la licencia vence en ${result.daysRemaining} días.`}
          </p>
        )}

        {details.length > 0 && (
          <>
            <Separator />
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
          </>
        )}
      </CardContent>
    </Card>
  )
}
