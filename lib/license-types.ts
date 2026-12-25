import { z } from "zod"

export const LICENSE_KEY_SEPARATOR = "@"
export const LIC_INFO_ROW_ID = 1
export const LIC_CODE_ROW_ID = 1
export const MAX_VALIDITY_DAYS = 36500

/** Días con los que UPLINK representa una licencia VIP sin vencimiento (360.000 ≈ 985 años). */
export const VIP_INFINITE_DAYS = 360000
/** Tope que aceptan el validador y las licencias VIP; las estándar siguen limitadas a MAX_VALIDITY_DAYS. */
export const MAX_LICENSE_VALIDITY_DAYS = VIP_INFINITE_DAYS

export interface VipValidityPreset {
  label: string
  /** Días del tramo cuando no es un año calendario o no hay una fecha de activación válida. */
  days: number
  /** Años calendario: el tramo vence el mismo día del año indicado (365 o 366 días según el año). */
  years?: number
}

export const VIP_VALIDITY_PRESETS: VipValidityPreset[] = [
  { label: "30 días", days: 30 },
  { label: "1 año", days: 365, years: 1 },
  { label: "2 años", days: 730, years: 2 },
  { label: "3 años", days: 1095, years: 3 },
  { label: "4 años", days: 1460, years: 4 },
  { label: "5 años", days: 1825, years: 5 },
  { label: "Tiempo infinito", days: VIP_INFINITE_DAYS },
]

export type LicenseKind = "standard" | "vip"

// bcrypt solo usa los primeros 72 bytes: una cadena más larga se truncaría y un cambio posterior pasaría desapercibido.
export const BCRYPT_MAX_BYTES = 72

// Acepta hashes de PHP password_hash ($2y$), bcryptjs ($2b$) y versiones antiguas ($2a$).
export const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/

// Costo bcrypt aceptado. Por debajo de 10 la firma es débil y un costo muy alto (p. ej. 31) permite
// bloquear el servidor enviando una clave manipulada.
export const MIN_BCRYPT_COST = 10
export const MAX_BCRYPT_COST = 14

// Mismos 7 días que BITSELL usa para avisar que la licencia está por vencer.
export const EXPIRING_SOON_DAYS = 7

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

/** Código manual de BITSELL: {hash}@{días}. El hash firma "{init}-{días}-{owner}" de lic_info. */
export interface LegacyLicenseCode {
  hashString: string
  validityDays: number
}

export type LicenseInputFormat = "uplink" | "legacy" | "unknown"

export type LicenseLifecycleState = "valid" | "expiring" | "expires_today" | "expired" | "not_started"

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

/**
 * Código manual que espera la pantalla «Actualizar licencia» de BITSELL: {hash}@{días}.
 * El hash firma «{init}-{días}-{propietario}» con el init que ya está en lic_info, y los días
 * son el total (qty) contados desde esa fecha, no los días restantes.
 */
export interface BitsellUpdateCode {
  code: string
  hashString: string
  /** init de lic_info sobre el que se firma el código. */
  activationDate: string
  /** qty (días totales) que guardará la actualización. */
  validityDays: number
  expirationDate: string
  /** owner de lic_info con el que se firma el código. */
  ownerName: string
  /** true si el código solo verifica después de aplicar el SQL que reemplaza lic_info. */
  requiresSql: boolean
}

/** Datos de la fila lic_info instalada en el negocio con los que BITSELL verifica la actualización. */
export interface CurrentLicenseData {
  activationDate: string
  ownerName: string
}

export interface GeneratedLicense {
  kind: LicenseKind
  /** Licencia VIP con validez por tiempo infinito (qty = VIP_INFINITE_DAYS). */
  isInfinite: boolean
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
  /**
   * Código que BITSELL acepta ahora en «Actualizar licencia»: firma el init y el owner de la
   * lic_info instalada y sobrescribe qty y string. Falta si no se indicaron esos datos o si la
   * licencia instalada no puede representarlos (ver directUpdateIssue).
   */
  bitsellUpdateCode?: BitsellUpdateCode
  /** Código que BITSELL acepta solo después de aplicar el SQL (lic_info ya con los datos nuevos). */
  bitsellUpdateCodeAfterSql?: BitsellUpdateCode
  /** Motivo por el que no se pudo firmar el código directo sobre la licencia instalada. */
  directUpdateIssue?: string
}

export interface ValidationResult {
  isValid: boolean
  message: string
  parsedData?: ParsedLicenseKey
  expirationDate?: string
  daysRemaining?: number
  isExpired?: boolean
  isPending?: boolean
  isInfinite?: boolean
  state?: LicenseLifecycleState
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

export function addDaysToIsoDate(isoDate: string, days: number): string | null {
  const startDate = parseLocalDate(isoDate)
  if (!startDate || !Number.isInteger(days)) return null
  return formatIsoDate(
    new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + days)
  )
}

/** Suma años calendario conservando mes y día; el 29 de febrero pasa al 28 en años no bisiestos. */
export function addCalendarYearsToIsoDate(isoDate: string, years: number): string | null {
  const startDate = parseLocalDate(isoDate)
  if (!startDate || !Number.isInteger(years)) return null
  const year = startDate.getFullYear() + years
  const month = startDate.getMonth()
  const lastDayOfMonth = new Date(year, month + 1, 0).getDate()
  return formatIsoDate(new Date(year, month, Math.min(startDate.getDate(), lastDayOfMonth)))
}

/** Días exactos transcurridos entre la fecha de activación y la fecha de vencimiento. */
export function calculateValidityDays(activationDate: string, expirationDate: string): number | null {
  const startDate = parseLocalDate(activationDate)
  const endDate = parseLocalDate(expirationDate)
  if (!startDate || !endDate) return null
  return daysBetween(startDate, endDate)
}

/** Días de un tramo VIP para la fecha de activación dada: los años se cuentan como años calendario. */
export function resolveVipPresetDays(preset: VipValidityPreset, activationDate: string): number {
  if (preset.years) {
    const anniversary = addCalendarYearsToIsoDate(activationDate, preset.years)
    if (anniversary) {
      const days = calculateValidityDays(activationDate, anniversary)
      if (days !== null && days >= 1) return days
    }
  }
  return preset.days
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
const INVISIBLE_CHARACTERS_PATTERN = /[\u200B-\u200D\u2060\uFEFF]/g

/**
 * Limpia una clave pegada desde correo o mensajería: quita caracteres invisibles y saltos de línea,
 * y espacios alrededor de cada parte. El propietario solo se recorta en los extremos.
 */
export function normalizeLicenseKey(raw: string): string {
  return raw
    .replace(INVISIBLE_CHARACTERS_PATTERN, "")
    .replace(/[\r\n\t]+/g, "")
    .split(LICENSE_KEY_SEPARATOR)
    .map((part) => part.trim())
    .join(LICENSE_KEY_SEPARATOR)
}

/** Separa una clave en sus 5 partes sin comprobar la firma. */
export function parseLicenseKey(licenseKey: string): ParsedLicenseKey | null {
  const parts = normalizeLicenseKey(licenseKey).split(LICENSE_KEY_SEPARATOR)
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

const LEGACY_CODE_PATTERN = /^(\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53})@(\d+)$/

/**
 * Código manual de BITSELL (y de su renovación online): {hash}@{días}. El hash firma
 * "{init}-{días}-{owner}" con los datos de lic_info, así que el código no puede validarse solo.
 */
export function parseLegacyLicenseCode(code: string): LegacyLicenseCode | null {
  const match = LEGACY_CODE_PATTERN.exec(normalizeLicenseKey(code))
  if (!match) return null

  const validityDays = Number(match[2])
  if (!Number.isSafeInteger(validityDays) || validityDays < 1 || validityDays > MAX_LICENSE_VALIDITY_DAYS) {
    return null
  }

  return { hashString: match[1], validityDays }
}

export function detectLicenseInputFormat(raw: string): LicenseInputFormat {
  if (parseLicenseKey(raw)) return "uplink"
  if (parseLegacyLicenseCode(raw)) return "legacy"
  return "unknown"
}

interface SqlRow {
  [column: string]: string | null | undefined
}

function readSqlString(sql: string, start: number): { value: string; next: number } | null {
  const quote = sql[start]
  const escapes: Record<string, string> = { n: "\n", r: "\r", t: "\t", "0": "\0" }
  let value = ""
  let index = start + 1

  while (index < sql.length) {
    const char = sql[index]
    if (char === "\\") {
      const escaped = sql[index + 1]
      if (escaped === undefined) return null
      value += escapes[escaped] ?? escaped
      index += 2
      continue
    }
    if (char === quote) {
      if (sql[index + 1] === quote) {
        value += quote
        index += 2
        continue
      }
      return { value, next: index + 1 }
    }
    value += char
    index += 1
  }
  return null
}

function readSqlValue(sql: string, start: number): { value: string | null; next: number } | null {
  let index = start
  while (index < sql.length && /\s/.test(sql[index])) index += 1

  if (sql[index] === "'" || sql[index] === '"') {
    const parsed = readSqlString(sql, index)
    return parsed ? { value: parsed.value, next: parsed.next } : null
  }

  let end = index
  while (end < sql.length && sql[end] !== "," && sql[end] !== ")" && !/\s/.test(sql[end])) end += 1
  const token = sql.slice(index, end)
  if (!token) return null
  return { value: /^null$/i.test(token) ? null : token, next: end }
}

function licenseKeyFromLicInfoRow(row: SqlRow): ParsedLicenseKey | null {
  const hashString = row.string?.trim()
  const licenseId = (row.license_id ?? row.licenseid)?.trim()
  const activationDate = row.init?.trim()
  const validityDaysText = row.qty?.trim()
  const ownerName = row.owner?.trim()
  if (!hashString || !licenseId || !activationDate || !validityDaysText || !ownerName) return null

  const validityDays = Number(validityDaysText)
  if (!Number.isInteger(validityDays)) return null

  return { hashString, licenseId, activationDate, validityDays, ownerName }
}

/**
 * Lee la fila lic_info desde una sentencia SQL (INSERT con lista de columnas o UPDATE ... SET),
 * como las que exporta phpMyAdmin o genera esta aplicación. Devuelve los datos para el formulario.
 */
export function parseLicInfoSql(sql: string): ParsedLicenseKey | null {
  const input = sql.trim()
  const insert =
    /INSERT\s+(?:IGNORE\s+)?INTO\s+[`"]?(?:[A-Za-z0-9_]+[`"]?\.)?[`"]?lic_info[`"]?\s*\(([^)]*)\)\s*VALUES\s*\(/i.exec(
      input
    )
  if (insert) {
    const columns = insert[1].split(",").map((column) => column.replace(/[`"\s]/g, "").toLowerCase())
    const values: (string | null)[] = []
    let index = insert.index + insert[0].length

    while (index < input.length) {
      const parsed = readSqlValue(input, index)
      if (!parsed) return null
      values.push(parsed.value)
      index = parsed.next
      while (index < input.length && /\s/.test(input[index])) index += 1
      if (input[index] === ",") {
        index += 1
        continue
      }
      break
    }
    if (input[index] !== ")" || columns.length !== values.length) return null

    const row: SqlRow = {}
    columns.forEach((column, position) => {
      row[column] = values[position]
    })
    return licenseKeyFromLicInfoRow(row)
  }

  const update = /UPDATE\s+[`"]?(?:[A-Za-z0-9_]+[`"]?\.)?[`"]?lic_info[`"]?\s+SET\s+/i.exec(input)
  if (!update) return null

  const row: SqlRow = {}
  let index = update.index + update[0].length
  while (index < input.length) {
    const assignment = /^[`"]?([A-Za-z_][A-Za-z0-9_]*)[`"]?\s*=\s*/.exec(input.slice(index))
    if (!assignment) break
    index += assignment[0].length

    const parsed = readSqlValue(input, index)
    if (!parsed) return null
    row[assignment[1].toLowerCase()] = parsed.value
    index = parsed.next
    while (index < input.length && /\s/.test(input[index])) index += 1
    if (input[index] === ",") {
      index += 1
      while (index < input.length && /\s/.test(input[index])) index += 1
      continue
    }
    break
  }
  return licenseKeyFromLicInfoRow(row)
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

/** Costo bcrypt de un hash ($2a$/$2b$/$2y$), o null si el prefijo no es de bcrypt. */
export function getBcryptCost(hash: string): number | null {
  const match = /^\$2[aby]\$(\d{2})\$/.exec(hash)
  return match ? Number(match[1]) : null
}

export function isBcryptCostAllowed(hash: string): boolean {
  const cost = getBcryptCost(hash)
  return cost !== null && cost >= MIN_BCRYPT_COST && cost <= MAX_BCRYPT_COST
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

// Validador y reemisión aceptan también las licencias VIP (hasta 360.000 días = tiempo infinito).
const extendedValidityDaysSchema = z.coerce
  .number({ invalid_type_error: "Los días de validez deben ser un número" })
  .int("Los días de validez deben ser un número entero")
  .min(1, "Los días de validez deben ser al menos 1")
  .max(
    MAX_LICENSE_VALIDITY_DAYS,
    `Los días de validez no pueden superar ${MAX_LICENSE_VALIDITY_DAYS.toLocaleString("es-ES")}`
  )

const activationDateSchema = z
  .string()
  .refine((value) => parseLocalDate(value) !== null, "Fecha de activación inválida (use YYYY-MM-DD)")

/**
 * Fecha local del navegador que genera la licencia. El servidor puede estar en otro huso horario y,
 * si ya pasó la medianoche UTC, contaría un día restante menos que BITSELL en el equipo del negocio.
 * Solo se acepta si coincide con la fecha del servidor o difiere en un día.
 */
const clientDateSchema = z
  .string()
  .refine((value) => parseLocalDate(value) !== null, "Fecha local inválida (use YYYY-MM-DD)")
  .optional()

const renewalSchema = z.object({
  previousLicenseKey: z
    .string()
    .trim()
    .min(1, "Pegue la clave de la licencia actual")
    .max(2048, "La clave de licencia es demasiado larga"),
  mode: z.enum(["replace", "extend"], { errorMap: () => ({ message: "Modo de renovación inválido" }) }),
})

/**
 * Fila lic_info instalada en el negocio. BITSELL verifica el código manual con
 * password_verify(init . '-' . días . '-' . owner) usando estos valores, no los de la licencia nueva.
 */
const currentLicenseSchema = z.object(
  {
    activationDate: activationDateSchema,
    ownerName: ownerNameSchema,
  },
  {
    required_error:
      "Indique la fecha de activación y el propietario de la licencia instalada (lic_info)",
    invalid_type_error:
      "Indique la fecha de activación y el propietario de la licencia instalada (lic_info)",
  }
)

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
  currentLicense: currentLicenseSchema.optional(),
  clientDate: clientDateSchema,
}).superRefine(addBcryptLimitIssue)

export type GenerateLicenseInput = z.infer<typeof generateLicenseInputSchema>

/**
 * Licencia VIP: misma firma y formato de 5 partes que la estándar, pero admite los tramos VIP
 * (30 días, 1 a 5 años y tiempo infinito = 360.000 días). Sustituye la licencia existente en
 * lic_info y en lic_code al aplicar su SQL.
 *
 * Exige los datos de la lic_info instalada (currentLicense) para poder firmar además el código
 * que BITSELL acepta en «Actualizar licencia» contra la licencia que ya está en el negocio.
 */
export const generateVipLicenseInputSchema = z
  .object({
    licenseId: licenseIdSchema,
    ownerName: ownerNameSchema,
    validityDays: extendedValidityDaysSchema,
    activationDate: activationDateSchema,
    currentLicense: currentLicenseSchema,
    clientDate: clientDateSchema,
  })
  .superRefine(addBcryptLimitIssue)

export type GenerateVipLicenseInput = z.infer<typeof generateVipLicenseInputSchema>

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
          return
        }
        if (!isBcryptCostAllowed(value)) {
          ctx.addIssue({
            code: "custom",
            message: `El hash usa un costo bcrypt no permitido. Use un costo entre ${MIN_BCRYPT_COST} y ${MAX_BCRYPT_COST}.`,
          })
        }
      }),
    licenseId: licenseIdSchema,
    ownerName: ownerNameSchema,
    activationDate: activationDateSchema,
    validityDays: extendedValidityDaysSchema,
  })
  .superRefine(addBcryptLimitIssue)

export type ValidateExistingLicenseInput = z.infer<typeof validateExistingLicenseInputSchema>

/**
 * Reemisión: genera una firma nueva y válida con los datos de una licencia existente.
 * No exige el hash anterior (puede estar dañado o vencido). Si se indica previousActivationDate,
 * el código BITSELL se firma sobre esa fecha original aunque la activación de la nueva cambie.
 */
export const reissueLicenseInputSchema = z
  .object({
    licenseId: licenseIdSchema,
    ownerName: ownerNameSchema,
    activationDate: activationDateSchema,
    validityDays: extendedValidityDaysSchema,
    previousActivationDate: activationDateSchema.optional(),
  })
  .superRefine(addBcryptLimitIssue)

export type ReissueLicenseInput = z.infer<typeof reissueLicenseInputSchema>

export const validateLicenseInputSchema = z.object({
  licenseKey: z
    .string()
    .trim()
    .min(1, "Ingrese una clave de licencia")
    .max(2048, "La clave de licencia es demasiado larga"),
})
