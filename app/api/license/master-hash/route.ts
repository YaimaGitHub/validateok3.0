import { NextRequest, NextResponse } from "next/server"
import { generateMasterPasswordHash } from "@/lib/license"
import { masterPasswordInputSchema, type MasterPasswordHashResponse } from "@/lib/master-password-types"

export async function POST(request: NextRequest) {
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
