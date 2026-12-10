import { createHash, createHmac, timingSafeEqual } from "crypto"

export const ACCESS_COOKIE_NAME = "uplink_access"
export const ACCESS_SESSION_MAX_AGE_SECONDS = 60 * 60 * 12

const SESSION_PURPOSE = "uplink-access-session-v1"

function readAccessPassword(): string | null {
  const password = process.env.UPLINK_ACCESS_PASSWORD
  return password ? password : null
}

function fingerprint(value: string): Buffer {
  return createHash("sha256").update(value).digest()
}

function deriveSessionToken(password: string): string {
  return createHmac("sha256", password).update(SESSION_PURPOSE).digest("hex")
}

export function isAccessPasswordConfigured(): boolean {
  return readAccessPassword() !== null
}

export function isValidAccessPassword(candidate: string): boolean {
  const password = readAccessPassword()
  if (!password) return false
  return timingSafeEqual(fingerprint(candidate), fingerprint(password))
}

export function createAccessToken(): string | null {
  const password = readAccessPassword()
  return password ? deriveSessionToken(password) : null
}

export function hasValidAccessToken(token: string | undefined): boolean {
  const expected = createAccessToken()
  if (!expected || !token) return false
  return timingSafeEqual(fingerprint(token), fingerprint(expected))
}
