import { timingSafeEqual } from "node:crypto"

export const ADMIN_SECRET_HEADER = "x-license-admin-secret"

export function isAdminSecretValid(provided: string | null): boolean {
  const expected = process.env.LICENSE_ADMIN_SECRET
  if (!expected || !provided) return false

  const expectedBuffer = Buffer.from(expected)
  const providedBuffer = Buffer.from(provided)
  return (
    expectedBuffer.length === providedBuffer.length && timingSafeEqual(expectedBuffer, providedBuffer)
  )
}
