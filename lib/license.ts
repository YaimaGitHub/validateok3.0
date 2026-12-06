import bcrypt from "bcryptjs"

export interface LicenseData {
  licenseId: string
  ownerName: string
  validityDays: number
  activationDate: string
}

export interface GeneratedLicense {
  // Datos individuales
  licenseId: string
  ownerName: string
  validityDays: number
  activationDate: string
  hashString: string
  
  // Clave completa formateada
  fullLicenseKey: string
  
  // Datos para la tabla lic_info
  licInfoData: {
    id: number
    init: string
    qty: number
    owner: string
    string: string
    license_id: string
  }
}

export interface ValidationResult {
  isValid: boolean
  message: string
  parsedData?: {
    hashString: string
    licenseId: string
    activationDate: string
    validityDays: number
    ownerName: string
  }
  expirationDate?: string
  daysRemaining?: number
  isExpired?: boolean
}

/**
 * Genera el string de validación para el hash bcrypt
 * Formato: {fecha}-{dias}-{nombre}
 */
export function generateValidationString(
  activationDate: string,
  validityDays: number,
  ownerName: string
): string {
  return `${activationDate}-${validityDays}-${ownerName}`
}

/**
 * Genera una licencia completa compatible con el sistema BITSELL
 */
export async function generateLicense(data: LicenseData): Promise<GeneratedLicense> {
  const { licenseId, ownerName, validityDays, activationDate } = data
  
  // Generar el string de validación
  const validationString = generateValidationString(activationDate, validityDays, ownerName)
  
  // Generar hash bcrypt (cost factor 10 para compatibilidad con PHP)
  const hashString = await bcrypt.hash(validationString, 10)
  
  // Formatear la clave de licencia completa
  // Formato: {hash}@{license_id}@{fecha}@{dias}@{nombre}
  const fullLicenseKey = `${hashString}@${licenseId}@${activationDate}@${validityDays}@${ownerName}`
  
  // Datos para insertar en la tabla lic_info
  const licInfoData = {
    id: 1,
    init: activationDate,
    qty: validityDays,
    owner: ownerName,
    string: hashString,
    license_id: licenseId
  }
  
  return {
    licenseId,
    ownerName,
    validityDays,
    activationDate,
    hashString,
    fullLicenseKey,
    licInfoData
  }
}

/**
 * Parsea una clave de licencia en sus componentes
 */
export function parseLicenseKey(licenseKey: string): ValidationResult["parsedData"] | null {
  const parts = licenseKey.split("@")
  
  if (parts.length !== 5) {
    return null
  }
  
  return {
    hashString: parts[0],
    licenseId: parts[1],
    activationDate: parts[2],
    validityDays: parseInt(parts[3], 10),
    ownerName: parts[4]
  }
}

/**
 * Calcula la fecha de expiración
 */
export function calculateExpirationDate(activationDate: string, validityDays: number): Date {
  const date = new Date(activationDate)
  date.setDate(date.getDate() + validityDays)
  return date
}

/**
 * Valida una clave de licencia completa
 */
export async function validateLicense(licenseKey: string): Promise<ValidationResult> {
  // Parsear la clave
  const parsedData = parseLicenseKey(licenseKey)
  
  if (!parsedData) {
    return {
      isValid: false,
      message: "Formato de licencia inválido. Debe contener 5 partes separadas por @"
    }
  }
  
  const { hashString, activationDate, validityDays, ownerName } = parsedData
  
  // Validar formato de fecha
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/
  if (!dateRegex.test(activationDate)) {
    return {
      isValid: false,
      message: "Formato de fecha inválido. Debe ser YYYY-MM-DD",
      parsedData
    }
  }
  
  // Validar días de validez
  if (isNaN(validityDays) || validityDays <= 0) {
    return {
      isValid: false,
      message: "Días de validez inválidos",
      parsedData
    }
  }
  
  // Generar string de validación y verificar hash
  const validationString = generateValidationString(activationDate, validityDays, ownerName)
  const isHashValid = await bcrypt.compare(validationString, hashString)
  
  if (!isHashValid) {
    return {
      isValid: false,
      message: "La licencia ha sido manipulada o es inválida. El hash no coincide.",
      parsedData
    }
  }
  
  // Calcular expiración
  const expirationDate = calculateExpirationDate(activationDate, validityDays)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  
  const timeDiff = expirationDate.getTime() - today.getTime()
  const daysRemaining = Math.ceil(timeDiff / (1000 * 60 * 60 * 24))
  const isExpired = daysRemaining < 0
  
  return {
    isValid: true,
    message: isExpired 
      ? `Licencia válida pero EXPIRADA hace ${Math.abs(daysRemaining)} días`
      : `Licencia válida. ${daysRemaining} días restantes`,
    parsedData,
    expirationDate: expirationDate.toISOString().split("T")[0],
    daysRemaining,
    isExpired
  }
}

/**
 * Genera el SQL para insertar la licencia en la base de datos
 */
export function generateSQLInsert(license: GeneratedLicense): string {
  const { licInfoData } = license
  
  return `-- Insertar licencia en lic_info
INSERT INTO lic_info (id, init, qty, owner, string, license_id)
VALUES (
  ${licInfoData.id},
  '${licInfoData.init}',
  ${licInfoData.qty},
  '${licInfoData.owner.replace(/'/g, "''")}',
  '${licInfoData.string}',
  '${licInfoData.license_id}'
);

-- O actualizar si ya existe
UPDATE lic_info SET
  init = '${licInfoData.init}',
  qty = ${licInfoData.qty},
  owner = '${licInfoData.owner.replace(/'/g, "''")}',
  string = '${licInfoData.string}',
  license_id = '${licInfoData.license_id}'
WHERE id = ${licInfoData.id};`
}
