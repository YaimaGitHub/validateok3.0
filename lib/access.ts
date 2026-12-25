import { createHash, createHmac, timingSafeEqual } from "crypto"
import { cookies } from "next/headers"

export const ACCESS_COOKIE_NAME = "uplink_access"
export const ACCESS_SESSION_MAX_AGE_SECONDS = 60 * 60 * 12

const SESSION_PURPOSE = "uplink-access-session-v1"
const ACCESS_PASSWORD_KEY = "UPLINK_ACCESS_PASSWORD"
const NUMBERED_ACCESS_PASSWORD_KEY = /^UPLINK_ACCESS_PASSWORD_(\d+)$/

function readAccessPassword(): string | null {
  let latest: { suffix: number; value: string } | null = null

  for (const [key, value] of Object.entries(process.env)) {
    if (!value) continue

    let suffix = -1
    if (key === ACCESS_PASSWORD_KEY) {
      suffix = 0
    } else {
      const match = NUMBERED_ACCESS_PASSWORD_KEY.exec(key)
      if (match) suffix = Number(match[1])
    }

    if (suffix < 0) continue
    if (!latest || suffix > latest.suffix) latest = { suffix, value }
  }

  return latest?.value ?? null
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

export async function hasAccessSession(): Promise<boolean> {
  const cookieStore = await cookies()
  return hasValidAccessToken(cookieStore.get(ACCESS_COOKIE_NAME)?.value)
}

export function hasValidAccessToken(token: string | undefined): boolean {
  const expected = createAccessToken()
  if (!expected || !token) return false
  return timingSafeEqual(fingerprint(token), fingerprint(expected))
}
