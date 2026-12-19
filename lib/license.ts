import bcrypt from "bcryptjs"
import {
  LICENSE_KEY_SEPARATOR,
  LIC_INFO_ROW_ID,
  MAX_VALIDITY_DAYS,
  daysBetween,
  exceedsBcryptLimit,
  formatIsoDate,
  generateValidationString,
  parseLocalDate,
  type GeneratedLicense,
  type GenerateLicenseInput,
  type LicInfoRecord,
  type ParsedLicenseKey,
  type ValidationResult,
} from "@/lib/license-types"

const BCRYPT_COST = 10
const BCRYPT_HASH_PATTERN = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/
// Sin ceros a la izquierda: "0365" y "365" firman el mismo dato, pero deben ser una sola clave válida.
const CANONICAL_VALIDITY_DAYS_PATTERN = /^[1-9]\d*$/

// UPLINK emite y acepta hashes $2b$ (el prefijo que genera bcryptjs). Al validar también se aceptan
// $2a$ y $2y$ (PHP password_hash): son el mismo algoritmo y bcryptjs entiende $2a$/$2b$.
const toNodeHash = (hash: string) => hash.replace(/^\$2y\$/, () => "$2b$")

const toSqlString = (value: string) => `'${value.replace(/\\/g, "\\\\").replace(/'/g, "''")}'`

/** Sentencia lista para ejecutar en bd_pos: sustituye la fila única de lic_info. */
export function buildLicInfoSql(record: LicInfoRecord): string {
  return [
    "INSERT INTO lic_info (id, init, qty, owner, string, license_id)",
    `VALUES (${record.id}, ${toSqlString(record.init)}, ${record.qty}, ${toSqlString(record.owner)}, ${toSqlString(record.string)}, ${toSqlString(record.license_id)})`,
    "ON DUPLICATE KEY UPDATE",
    "  init = VALUES(init),",
    "  qty = VALUES(qty),",
    "  owner = VALUES(owner),",
    "  string = VALUES(string),",
    "  license_id = VALUES(license_id);",
  ].join("\n")
}

export async function generateLicense(input: GenerateLicenseInput): Promise<GeneratedLicense> {
  const { licenseId, ownerName, validityDays, activationDate } = input

  const validationString = generateValidationString(activationDate, validityDays, ownerName)
  const hashString = await bcrypt.hash(validationString, BCRYPT_COST)

  // Comprobación de seguridad: nunca se entrega una clave que no valide.
  if (!(await bcrypt.compare(validationString, hashString))) {
    throw new Error("El hash generado no supera la verificación")
  }

  // Formato: {hash_bcrypt}@{license_id}@{fecha_activacion}@{dias_validez}@{nombre_propietario}
  const fullLicenseKey = [hashString, licenseId, activationDate, validityDays, ownerName].join(
    LICENSE_KEY_SEPARATOR
  )

  const licInfoData: LicInfoRecord = {
    id: LIC_INFO_ROW_ID,
    init: activationDate,
    qty: validityDays,
    owner: ownerName,
    string: hashString,
    license_id: licenseId,
  }

  return {
    licenseId,
    ownerName,
    validityDays,
    activationDate,
    hashString,
    fullLicenseKey,
    licInfoData,
    sqlStatement: buildLicInfoSql(licInfoData),
  }
}

/** Hash bcrypt con prefijo $2y$ (PHP password_hash), el formato de la contraseña maestra de UPLINK. */
export async function generateMasterPasswordHash(password: string): Promise<string> {
  return (await bcrypt.hash(password, BCRYPT_COST)).replace(/^\$2[ab]\$/, () => "$2y$")
}

export function parseLicenseKey(licenseKey: string): ParsedLicenseKey | null {
  const parts = licenseKey.split(LICENSE_KEY_SEPARATOR)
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

function invalidResult(message: string, parsedData?: ParsedLicenseKey): ValidationResult {
  return { isValid: false, message, parsedData }
}

export async function validateLicense(
  licenseKey: string,
  now: Date = new Date()
): Promise<ValidationResult> {
  const parsedData = parseLicenseKey(licenseKey)
  if (!parsedData) {
    return invalidResult("Formato inválido. La clave debe tener 5 partes separadas por @")
  }

  const { hashString, licenseId, activationDate, validityDays, ownerName } = parsedData

  const startDate = parseLocalDate(activationDate)
  if (!startDate) {
    return invalidResult("Fecha de activación inválida. Debe ser YYYY-MM-DD", parsedData)
  }

  if (!Number.isInteger(validityDays) || validityDays < 1 || validityDays > MAX_VALIDITY_DAYS) {
    return invalidResult("Días de validez inválidos", parsedData)
  }

  if (!licenseId || !ownerName) {
    return invalidResult("Faltan el ID de licencia o el nombre del propietario", parsedData)
  }

  if (!BCRYPT_HASH_PATTERN.test(hashString)) {
    return invalidResult("Formato de hash inválido", parsedData)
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

  let message = `Licencia válida. ${daysRemaining} días restantes`
  if (isPending) {
    message = `Licencia válida. Se activará el ${activationDate} (en ${daysUntilActivation} días)`
  } else if (isExpired) {
    message = `Licencia válida pero EXPIRADA hace ${Math.abs(daysRemaining)} días`
  }

  return {
    isValid: true,
    message,
    parsedData,
    expirationDate: formatIsoDate(expirationDate),
    daysRemaining,
    isExpired,
    isPending,
  }
}
