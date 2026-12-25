import bcrypt from "bcryptjs"
import {
  BCRYPT_HASH_PATTERN,
  EXPIRING_SOON_DAYS,
  LICENSE_KEY_SEPARATOR,
  LIC_CODE_ROW_ID,
  LIC_INFO_ROW_ID,
  MAX_BCRYPT_COST,
  MAX_LICENSE_VALIDITY_DAYS,
  MAX_VALIDITY_DAYS,
  VIP_INFINITE_DAYS,
  MIN_BCRYPT_COST,
  daysBetween,
  exceedsBcryptLimit,
  formatIsoDate,
  generateValidationString,
  isBcryptCostAllowed,
  parseLegacyLicenseCode,
  parseLocalDate,
  parseLicenseKey,
  planRenewal,
  type BitsellUpdateCode,
  type GeneratedLicense,
  type GenerateLicenseInput,
  type GenerateVipLicenseInput,
  type LicInfoRecord,
  type LicenseLifecycleState,
  type ParsedLicenseKey,
  type ReissueLicenseInput,
  type RenewalInfo,
  type ValidateExistingLicenseInput,
  type ValidationResult,
} from "@/lib/license-types"

const BCRYPT_COST = 10

/** Error de negocio al generar: el mensaje es apto para mostrarse al usuario (HTTP 400). */
export class LicenseGenerationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "LicenseGenerationError"
  }
}

export { parseLicenseKey }

// Al validar se aceptan $2a$, $2b$ y $2y$: son el mismo algoritmo y bcryptjs entiende los tres.
const toNodeHash = (hash: string) => hash.replace(/^\$2y\$/, () => "$2b$")

// UPLINK y BITSELL verifican con password_verify de PHP, cuyo formato nativo es $2y$ (password_hash).
// El cuerpo bcrypt de bcryptjs es idéntico; solo se cambia el prefijo para que PHP lo acepte siempre.
const toPhpBcryptHash = (hash: string) => hash.replace(/^\$2[ab]\$/, () => "$2y$")

const toSqlString = (value: string) => `'${value.replace(/\\/g, "\\\\").replace(/'/g, "''")}'`

/**
 * Sentencias listas para ejecutar en bd_pos: sustituyen la fila única de lic_info y la de lic_code.
 * UPLINK guarda en lic_info los datos de la licencia y en lic_code la firma bcrypt de la licencia
 * vigente; al reemplazar una licencia existente se actualizan las dos tablas.
 */
export function buildLicInfoSql(record: LicInfoRecord, renewal?: RenewalInfo): string {
  const header = renewal
    ? [
        `-- Renovación (${renewal.mode === "extend" ? `suma ${renewal.carriedDays} días restantes` : "sustitución"}): reemplaza la licencia ${renewal.previousLicenseId}, que vencía el ${renewal.previousExpirationDate}.`,
      ]
    : []
  return [
    ...header,
    "INSERT INTO lic_info (id, init, qty, owner, string, license_id)",
    `VALUES (${record.id}, ${toSqlString(record.init)}, ${record.qty}, ${toSqlString(record.owner)}, ${toSqlString(record.string)}, ${toSqlString(record.license_id)})`,
    "ON DUPLICATE KEY UPDATE",
    "  init = VALUES(init),",
    "  qty = VALUES(qty),",
    "  owner = VALUES(owner),",
    "  string = VALUES(string),",
    "  license_id = VALUES(license_id);",
    "",
    "-- Firma de la licencia vigente (misma que string de lic_info).",
    "INSERT INTO lic_code (id, code)",
    `VALUES (${LIC_CODE_ROW_ID}, ${toSqlString(record.string)})`,
    "ON DUPLICATE KEY UPDATE",
    "  code = VALUES(code);",
  ].join("\n")
}

/** Reconstruye la clave completa con el mismo formato de 5 partes que separa parseLicenseKey. */
export function buildLicenseKey(parts: ParsedLicenseKey): string {
  return [
    parts.hashString,
    parts.licenseId,
    parts.activationDate,
    parts.validityDays,
    parts.ownerName,
  ].join(LICENSE_KEY_SEPARATOR)
}

export async function generateLicense(
  input: GenerateLicenseInput,
  now: Date = new Date()
): Promise<GeneratedLicense> {
  const { licenseId, ownerName } = input
  let { validityDays, activationDate } = input
  let renewal: RenewalInfo | undefined
  let previousActivationDate: string | undefined

  if (input.renewal) {
    const previous = await validateLicense(input.renewal.previousLicenseKey, now)
    if (!previous.isValid || !previous.parsedData || !previous.expirationDate) {
      throw new LicenseGenerationError(`La licencia actual no es válida: ${previous.message}`)
    }
    if (previous.parsedData.ownerName.trim() !== ownerName) {
      throw new LicenseGenerationError(
        `La licencia actual pertenece a "${previous.parsedData.ownerName}". Una renovación debe conservar el mismo propietario.`
      )
    }
    if (previous.parsedData.licenseId === licenseId) {
      throw new LicenseGenerationError("El ID de la licencia nueva debe ser distinto al de la licencia actual")
    }

    const plan = planRenewal(previous.expirationDate, activationDate, validityDays, input.renewal.mode)
    if (!plan) throw new LicenseGenerationError("No se pudo calcular la renovación")
    if (plan.validityDays > MAX_VALIDITY_DAYS) {
      throw new LicenseGenerationError(
        `La renovación sumaría ${plan.validityDays.toLocaleString("es-ES")} días y el máximo es ${MAX_VALIDITY_DAYS.toLocaleString("es-ES")}. Reduzca los días o use el modo Sustituir.`
      )
    }

    activationDate = plan.activationDate
    validityDays = plan.validityDays
    previousActivationDate = previous.parsedData.activationDate
    renewal = {
      mode: input.renewal.mode,
      previousLicenseId: previous.parsedData.licenseId,
      previousExpirationDate: previous.expirationDate,
      carriedDays: plan.carriedDays,
      requestedDays: input.validityDays,
    }
  }

  const validationString = generateValidationString(activationDate, validityDays, ownerName)
  if (exceedsBcryptLimit(validationString)) {
    throw new LicenseGenerationError("Los datos de la licencia superan el límite de verificación. Acorte el nombre del propietario.")
  }

  const hashString = toPhpBcryptHash(await bcrypt.hash(validationString, BCRYPT_COST))

  // Formato: {hash_bcrypt}@{license_id}@{fecha_activacion}@{dias_validez}@{nombre_propietario}
  const fullLicenseKey = [hashString, licenseId, activationDate, validityDays, ownerName].join(
    LICENSE_KEY_SEPARATOR
  )

  // Comprobación de seguridad: la clave se valida con el mismo algoritmo que el validador antes de entregarla.
  const verification = await validateLicense(fullLicenseKey, now)
  if (!verification.isValid || !verification.expirationDate || verification.daysRemaining === undefined) {
    throw new Error(`La licencia generada no supera la verificación: ${verification.message}`)
  }
  if (verification.isExpired) {
    throw new LicenseGenerationError(
      `La licencia resultante ya estaría vencida (venció el ${verification.expirationDate}). Use una fecha de activación más reciente o más días.`
    )
  }

  const licInfoData: LicInfoRecord = {
    id: LIC_INFO_ROW_ID,
    init: activationDate,
    qty: validityDays,
    owner: ownerName,
    string: hashString,
    license_id: licenseId,
  }

  const bitsellUpdateCode = await createBitsellUpdateCode({
    hashString,
    activationDate,
    validityDays,
    ownerName,
    expirationDate: verification.expirationDate,
    originalActivationDate: previousActivationDate,
  })

  return {
    kind: "standard",
    isInfinite: validityDays >= VIP_INFINITE_DAYS,
    licenseId,
    ownerName,
    validityDays,
    activationDate,
    hashString,
    fullLicenseKey,
    expirationDate: verification.expirationDate,
    licInfoData,
    sqlStatement: buildLicInfoSql(licInfoData, renewal),
    verification: {
      isValid: true,
      message: verification.message,
      expirationDate: verification.expirationDate,
      daysRemaining: verification.daysRemaining,
      isPending: Boolean(verification.isPending),
    },
    renewal,
    bitsellUpdateCode,
  }
}

/**
 * Licencia VIP: misma firma bcrypt y mismo formato de 5 partes que la licencia estándar (idéntico
 * al de la licencia válida de referencia), pero admite tramos VIP y el modo tiempo infinito
 * (qty = 360.000 días, el valor que usa UPLINK para una licencia sin vencimiento).
 * El SQL resultante sustituye la licencia existente en lic_info y en lic_code.
 */
export async function generateVipLicense(
  input: GenerateVipLicenseInput,
  now: Date = new Date()
): Promise<GeneratedLicense> {
  const license = await generateLicense(input, now)
  const isInfinite = license.validityDays >= VIP_INFINITE_DAYS
  const kindLabel = isInfinite ? "VIP tiempo infinito" : "VIP"

  return {
    ...license,
    kind: "vip",
    isInfinite,
    sqlStatement: `-- Licencia ${kindLabel}: ${license.licenseId} · ${license.ownerName}. Sustituye la licencia existente en lic_info y lic_code.\n${license.sqlStatement}`,
  }
}

/**
 * Construye el código {hash}@{días} que valida la pantalla «Actualizar licencia» de BITSELL.
 * BITSELL conserva el init de lic_info y solo guarda qty y string, así que el hash debe firmar
 * ese init original con los días totales hasta el vencimiento deseado (init + días = vencimiento).
 */
async function createBitsellUpdateCode(params: {
  hashString: string
  activationDate: string
  validityDays: number
  ownerName: string
  expirationDate: string
  originalActivationDate?: string
}): Promise<BitsellUpdateCode | undefined> {
  const baseDate = params.originalActivationDate ?? params.activationDate
  const baseStart = parseLocalDate(baseDate)
  const expiration = parseLocalDate(params.expirationDate)
  if (!baseStart || !expiration) return undefined

  const validityDays = daysBetween(baseStart, expiration)
  if (!Number.isSafeInteger(validityDays) || validityDays < 1 || validityDays > MAX_LICENSE_VALIDITY_DAYS) {
    return undefined
  }

  const validationString = generateValidationString(baseDate, validityDays, params.ownerName)
  if (exceedsBcryptLimit(validationString)) return undefined

  const hashString =
    baseDate === params.activationDate && validityDays === params.validityDays
      ? params.hashString
      : toPhpBcryptHash(await bcrypt.hash(validationString, BCRYPT_COST))

  return {
    code: [hashString, validityDays].join(LICENSE_KEY_SEPARATOR),
    hashString,
    activationDate: baseDate,
    validityDays,
    expirationDate: params.expirationDate,
  }
}

/**
 * Reemite una licencia válida sobre una existente conservando (o corrigiendo) ID, propietario,
 * fecha de activación y días totales. No exige que la licencia anterior verifique: sirve para
 * reparar filas lic_info con hash dañado, vencido o firmado con otro formato.
 */
export async function reissueLicense(
  input: ReissueLicenseInput,
  now: Date = new Date()
): Promise<GeneratedLicense> {
  const { previousActivationDate, ...licenseInput } = input
  const license = await generateLicense(licenseInput, now)

  const bitsellUpdateCode = previousActivationDate
    ? await createBitsellUpdateCode({
        hashString: license.hashString,
        activationDate: license.activationDate,
        validityDays: license.validityDays,
        ownerName: license.ownerName,
        expirationDate: license.expirationDate,
        originalActivationDate: previousActivationDate,
      })
    : license.bitsellUpdateCode

  return {
    ...license,
    bitsellUpdateCode,
    sqlStatement: `-- Reemisión: sustituye la licencia existente ${license.licenseId} de ${license.ownerName}.\n${license.sqlStatement}`,
  }
}

/** Hash bcrypt con prefijo $2y$ (PHP password_hash), el formato de la contraseña maestra de UPLINK. */
export async function generateMasterPasswordHash(password: string): Promise<string> {
  return (await bcrypt.hash(password, BCRYPT_COST)).replace(/^\$2[ab]\$/, () => "$2y$")
}

function invalidResult(message: string, parsedData?: ParsedLicenseKey): ValidationResult {
  return { isValid: false, message, parsedData }
}

export async function validateLicense(
  licenseKey: string,
  now: Date = new Date()
): Promise<ValidationResult> {
  const parsedData = parseLicenseKey(licenseKey)
  if (!parsedData) {
    if (parseLegacyLicenseCode(licenseKey)) {
      return invalidResult(
        "Código manual BITSELL detectado (hash@días). No contiene la fecha de activación ni el propietario: valídelo en «Validar existente» junto con los datos de lic_info."
      )
    }
    return invalidResult(
      "Formato inválido. La clave debe tener 5 partes separadas por @: hash@id@fecha@días@propietario"
    )
  }

  const { hashString, licenseId, activationDate, validityDays, ownerName } = parsedData

  const startDate = parseLocalDate(activationDate)
  if (!startDate) {
    return invalidResult("Fecha de activación inválida. Debe ser YYYY-MM-DD", parsedData)
  }

  if (!Number.isInteger(validityDays) || validityDays < 1 || validityDays > MAX_LICENSE_VALIDITY_DAYS) {
    return invalidResult("Días de validez inválidos", parsedData)
  }

  if (!licenseId || !ownerName) {
    return invalidResult("Faltan el ID de licencia o el nombre del propietario", parsedData)
  }

  if (!/^[A-Za-z0-9_-]{1,64}$/.test(licenseId)) {
    return invalidResult("ID de licencia inválido: use letras, números, guion o guion bajo", parsedData)
  }

  if (!BCRYPT_HASH_PATTERN.test(hashString)) {
    return invalidResult("Formato de hash inválido", parsedData)
  }

  if (!isBcryptCostAllowed(hashString)) {
    return invalidResult(
      `El hash usa un costo bcrypt no permitido (se aceptan entre ${MIN_BCRYPT_COST} y ${MAX_BCRYPT_COST})`,
      parsedData
    )
  }

  const validationString = generateValidationString(activationDate, validityDays, ownerName)

  if (exceedsBcryptLimit(validationString)) {
    return invalidResult(
      "Los datos de la licencia superan el límite de verificación y no pueden comprobarse",
      parsedData
    )
  }

  const isHashValid = await bcrypt
    .compare(validationString, toNodeHash(hashString))
    .catch(() => false)

  if (!isHashValid) {
    return invalidResult("La licencia ha sido manipulada o es inválida. El hash no coincide.", parsedData)
  }

  const expirationDate = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate() + validityDays
  )
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const daysRemaining = daysBetween(today, expirationDate)
  const daysUntilActivation = daysBetween(today, startDate)
  const isPending = daysUntilActivation > 0
  const isExpired = daysRemaining < 0
  const isInfinite = validityDays >= VIP_INFINITE_DAYS
  const state: LicenseLifecycleState = isPending
    ? "not_started"
    : isExpired
      ? "expired"
      : isInfinite
        ? "valid"
        : daysRemaining === 0
          ? "expires_today"
          : daysRemaining <= EXPIRING_SOON_DAYS
            ? "expiring"
            : "valid"

  let message = `Licencia válida. ${daysRemaining} días restantes`
  if (isPending) {
    message = `Licencia válida. Se activará el ${activationDate} (en ${daysUntilActivation} días)`
  } else if (isExpired) {
    message = `Licencia válida pero EXPIRADA hace ${Math.abs(daysRemaining)} días`
  } else if (isInfinite) {
    message = `Licencia VIP válida. Tiempo infinito (${validityDays.toLocaleString("es-ES")} días)`
  } else if (state === "expires_today") {
    message = "Licencia válida. Vence hoy"
  } else if (state === "expiring") {
    message = `Licencia válida por vencer. ${daysRemaining} días restantes`
  }

  return {
    isValid: true,
    message,
    parsedData,
    expirationDate: formatIsoDate(expirationDate),
    daysRemaining,
    isExpired,
    isPending,
    isInfinite,
    state,
  }
}

/**
 * Valida una licencia existente o inválida a partir de los datos de su fila lic_info
 * (hash, license_id, fecha de activación, días de validez y propietario).
 * Acepta hashes de UPLINK ($2b$) y de BITSELL/PHP ($2y$), cuya firma es la misma
 * fecha-días-propietario; el ID viaja en la clave sin firmarse.
 */
export async function validateExistingLicense(
  input: ValidateExistingLicenseInput,
  now: Date = new Date()
): Promise<ValidationResult> {
  return validateLicense(buildLicenseKey(input), now)
}
