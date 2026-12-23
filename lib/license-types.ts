import { z } from "zod"

export const LICENSE_KEY_SEPARATOR = "@"
export const LIC_INFO_ROW_ID = 1
export const MAX_VALIDITY_DAYS = 36500

// bcrypt solo usa los primeros 72 bytes: una cadena más larga se truncaría y un cambio posterior pasaría desapercibido.
export const BCRYPT_MAX_BYTES = 72

// Acepta hashes de PHP password_hash ($2y$), bcryptjs ($2b$) y versiones antiguas ($2a$).
export const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export interface LicInfoRecord {
  id: number
  init: string
  qty: number
  owner: string
  string: string
  license_id: string
}

export interface ParsedLicenseKey {
  hashString: string
  licenseId: string
  activationDate: string
  validityDays: number
  ownerName: string
}

export type RenewalMode = "replace" | "extend"

export const RENEWAL_MODE_LABELS: Record<RenewalMode, string> = {
  replace: "Sustituir",
  extend: "Renovar sumando días restantes",
}

export interface RenewalInfo {
  mode: RenewalMode
  previousLicenseId: string
  previousExpirationDate: string
  /** Días que quedaban de la licencia anterior y se suman a la nueva (solo en modo extend). */
  carriedDays: number
  requestedDays: number
}

export interface LicenseVerification {
  isValid: boolean
  message: string
  expirationDate: string
  daysRemaining: number
  isPending: boolean
}

export interface GeneratedLicense {
  licenseId: string
  ownerName: string
  validityDays: number
  activationDate: string
  hashString: string
  fullLicenseKey: string
  expirationDate: string
  licInfoData: LicInfoRecord
  sqlStatement: string
  /** Resultado de validar la clave recién generada con el mismo algoritmo que usa el validador. */
  verification: LicenseVerification
  renewal?: RenewalInfo
}

export interface ValidationResult {
  isValid: boolean
  message: string
  parsedData?: ParsedLicenseKey
  expirationDate?: string
  daysRemaining?: number
  isExpired?: boolean
  isPending?: boolean
}

const DAY_IN_MS = 24 * 60 * 60 * 1000

/** Interpreta YYYY-MM-DD como fecha local (evita el desfase de UTC) y rechaza fechas inexistentes. */
export function parseLocalDate(isoDate: string): Date | null {
  if (!ISO_DATE_PATTERN.test(isoDate)) return null

  const [year, month, day] = isoDate.split("-").map(Number)
  const date = new Date(year, month - 1, day)
  const isExistingDate =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day

  return isExistingDate ? date : null
}

export function formatIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function calculateExpirationDate(activationDate: string, validityDays: number): string | null {
  const startDate = parseLocalDate(activationDate)
  if (!startDate || !Number.isInteger(validityDays) || validityDays < 1) return null

  return formatIsoDate(
    new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + validityDays)
  )
}

export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_IN_MS)
}

/**
 * Cadena que UPLINK firma con bcrypt: {fecha}-{dias}-{propietario}.
 * El ID de licencia viaja en la clave pero NO forma parte de la firma.
 */
export function generateValidationString(
  activationDate: string,
  validityDays: number,
  ownerName: string
): string {
  return `${activationDate}-${validityDays}-${ownerName}`
}

/** ID numérico de 10 dígitos (sin ceros a la izquierda), como los de las licencias de UPLINK. */
export function generateLicenseId(): string {
  const [random] = crypto.getRandomValues(new Uint32Array(1))
  return String(1_000_000_000 + (random % 9_000_000_000))
}

// Sin ceros a la izquierda: "0365" y "365" firman el mismo dato, pero deben ser una sola clave válida.
const CANONICAL_VALIDITY_DAYS_PATTERN = /^[1-9]\d*$/

/** Separa una clave en sus 5 partes sin comprobar la firma. */
export function parseLicenseKey(licenseKey: string): ParsedLicenseKey | null {
  const parts = licenseKey.trim().split(LICENSE_KEY_SEPARATOR)
  if (parts.length !== 5) return null

  const [hashString, licenseId, activationDate, validityDaysText, ownerName] = parts
  if (!CANONICAL_VALIDITY_DAYS_PATTERN.test(validityDaysText)) return null

  return {
    hashString,
    licenseId,
    activationDate,
    validityDays: Number(validityDaysText),
    ownerName,
  }
}

export interface RenewalPlan {
  activationDate: string
  validityDays: number
  carriedDays: number
}

/**
 * Algoritmo de renovación. UPLINK guarda una sola licencia (fila id 1 de lic_info), así que la nueva
 * siempre sustituye a la anterior en cuanto se aplica el SQL.
 * - replace: la nueva vale exactamente lo que se pida.
 * - extend: se suman los días que le quedaban a la actual contados desde la fecha de activación de la nueva,
 *   de modo que la nueva termine en (vencimiento actual + días pedidos) y no se pierda tiempo ya pagado.
 */
export function planRenewal(
  previousExpirationDate: string,
  activationDate: string,
  requestedDays: number,
  mode: RenewalMode
): RenewalPlan | null {
  const start = parseLocalDate(activationDate)
  const previousEnd = parseLocalDate(previousExpirationDate)
  if (!start || !previousEnd) return null

  const carriedDays = mode === "extend" ? Math.max(0, daysBetween(start, previousEnd)) : 0
  return { activationDate, validityDays: requestedDays + carriedDays, carriedDays }
}

export function exceedsBcryptLimit(value: string): boolean {
  return new TextEncoder().encode(value).length > BCRYPT_MAX_BYTES
}

const licenseIdSchema = z
  .string()
  .trim()
  .min(1, "Indique el ID de licencia")
  .max(64, "El ID de licencia no puede superar 64 caracteres")
  .regex(/^[A-Za-z0-9_-]+$/, "Use solo letras, números, guion o guion bajo")

const ownerNameSchema = z
  .string()
  .trim()
  .min(1, "Indique el nombre del propietario")
  .max(120, "El nombre no puede superar 120 caracteres")
  .regex(/^[^\u0000-\u001F\u007F@]+$/, "El nombre no puede contener caracteres de control ni el carácter @")

const validityDaysSchema = z.coerce
  .number({ invalid_type_error: "Los días de validez deben ser un número" })
  .int("Los días de validez deben ser un número entero")
  .min(1, "Los días de validez deben ser al menos 1")
  .max(MAX_VALIDITY_DAYS, `Los días de validez no pueden superar ${MAX_VALIDITY_DAYS}`)

const activationDateSchema = z
  .string()
  .refine((value) => parseLocalDate(value) !== null, "Fecha de activación inválida (use YYYY-MM-DD)")

const renewalSchema = z.object({
  previousLicenseKey: z
    .string()
    .trim()
    .min(1, "Pegue la clave de la licencia actual")
    .max(2048, "La clave de licencia es demasiado larga"),
  mode: z.enum(["replace", "extend"], { errorMap: () => ({ message: "Modo de renovación inválido" }) }),
})

function addBcryptLimitIssue(
  input: { activationDate: string; validityDays: number; ownerName: string },
  ctx: z.RefinementCtx
) {
  const validationString = generateValidationString(
    input.activationDate,
    input.validityDays,
    input.ownerName
  )
  if (exceedsBcryptLimit(validationString)) {
    ctx.addIssue({
      code: "custom",
      path: ["ownerName"],
      message: `Los datos de la licencia superan ${BCRYPT_MAX_BYTES} bytes. Acorte el nombre del propietario.`,
    })
  }
}

export const generateLicenseInputSchema = z.object({
  licenseId: licenseIdSchema,
  ownerName: ownerNameSchema,
  validityDays: validityDaysSchema,
  activationDate: activationDateSchema,
  renewal: renewalSchema.optional(),
}).superRefine(addBcryptLimitIssue)

export type GenerateLicenseInput = z.infer<typeof generateLicenseInputSchema>

/** Valida una licencia existente reconstruida con los datos de su fila lic_info. */
export const validateExistingLicenseInputSchema = z
  .object({
    hashString: z
      .string()
      .trim()
      .min(1, "Pegue el hash bcrypt de la licencia")
      .max(512, "El hash es demasiado largo")
      .superRefine((value, ctx) => {
        const expectedLength = 60
        if (value.length !== expectedLength) {
          ctx.addIssue({
            code: "custom",
            message: `El hash bcrypt debe tener ${expectedLength} caracteres y este tiene ${value.length}. Verifique que se copió completo.`,
          })
          return
        }
        if (!BCRYPT_HASH_PATTERN.test(value)) {
          ctx.addIssue({
            code: "custom",
            message: "Formato de hash inválido. Use un hash bcrypt como $2y$10$...",
          })
        }
      }),
    licenseId: licenseIdSchema,
    ownerName: ownerNameSchema,
    activationDate: activationDateSchema,
    validityDays: validityDaysSchema,
  })
  .superRefine(addBcryptLimitIssue)

export type ValidateExistingLicenseInput = z.infer<typeof validateExistingLicenseInputSchema>

export const validateLicenseInputSchema = z.object({
  licenseKey: z
    .string()
    .trim()
    .min(1, "Ingrese una clave de licencia")
    .max(2048, "La clave de licencia es demasiado larga"),
})
