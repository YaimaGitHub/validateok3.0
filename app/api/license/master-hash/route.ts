import { NextRequest, NextResponse } from "next/server"
import { ADMIN_SECRET_HEADER, isAdminSecretValid } from "@/lib/admin-secret"
import { generateMasterPasswordHash } from "@/lib/license"
import { masterPasswordInputSchema, type MasterPasswordHashResponse } from "@/lib/master-password-types"

export async function POST(request: NextRequest) {
  if (!process.env.LICENSE_ADMIN_SECRET) {
    return NextResponse.json({ error: "Generación de licencias no disponible" }, { status: 503 })
  }

  if (!isAdminSecretValid(request.headers.get(ADMIN_SECRET_HEADER))) {
    return NextResponse.json({ error: "Clave de administrador incorrecta" }, { status: 401 })
  }

  const body: unknown = await request.json().catch(() => null)
  const parsed = masterPasswordInputSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Contraseña inválida" },
      { status: 400 }
    )
  }

  try {
    const hash = await generateMasterPasswordHash(parsed.data.password)
    const response: MasterPasswordHashResponse = { hash }
    return NextResponse.json(response)
  } catch (error) {
    // No se registra la contraseña: solo el error técnico.
    console.error("Error generating master password hash:", error instanceof Error ? error.name : "unknown")
    return NextResponse.json({ error: "Error interno al generar el hash" }, { status: 500 })
  }
}
