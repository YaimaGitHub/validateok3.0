import { z } from "zod"
import { BCRYPT_MAX_BYTES, exceedsBcryptLimit } from "@/lib/license-types"

export const MASTER_PASSWORD_MIN_LENGTH = 8

export const masterPasswordInputSchema = z.object({
  password: z
    .string()
    .min(MASTER_PASSWORD_MIN_LENGTH, `La contraseña debe tener al menos ${MASTER_PASSWORD_MIN_LENGTH} caracteres`)
    .refine(
      (value) => !exceedsBcryptLimit(value),
      `La contraseña no puede superar ${BCRYPT_MAX_BYTES} bytes`
    ),
})

export type MasterPasswordInput = z.infer<typeof masterPasswordInputSchema>

export interface MasterPasswordHashResponse {
  hash: string
}
