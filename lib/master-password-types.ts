import { z } from "zod"

export const MASTER_PASSWORD_MIN_LENGTH = 8

// bcrypt solo usa los primeros 72 bytes; una contraseña más larga se truncaría sin avisar.
const BCRYPT_MAX_BYTES = 72

export const masterPasswordInputSchema = z.object({
  password: z
    .string()
    .min(MASTER_PASSWORD_MIN_LENGTH, `La contraseña debe tener al menos ${MASTER_PASSWORD_MIN_LENGTH} caracteres`)
    .refine(
      (value) => new TextEncoder().encode(value).length <= BCRYPT_MAX_BYTES,
      `La contraseña no puede superar ${BCRYPT_MAX_BYTES} bytes`
    ),
})

export type MasterPasswordInput = z.infer<typeof masterPasswordInputSchema>

export interface MasterPasswordHashResponse {
  hash: string
}
