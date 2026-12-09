import { timingSafeEqual } from "node:crypto"
import { NextRequest, NextResponse } from "next/server"
import { generateLicense } from "@/lib/license"
import { generateLicenseInputSchema } from "@/lib/license-types"

const ADMIN_SECRET_HEADER = "x-license-admin-secret"

function isAdminSecretValid(provided: string | null): boolean {
  const expected = process.env.LICENSE_ADMIN_SECRET
  if (!expected || !provided) return false

  const expectedBuffer = Buffer.from(expected)
  const providedBuffer = Buffer.from(provided)
  return (
    expectedBuffer.length === providedBuffer.length && timingSafeEqual(expectedBuffer, providedBuffer)
  )
}

export async function POST(request: NextRequest) {
  if (!process.env.LICENSE_ADMIN_SECRET) {
    return NextResponse.json({ error: "Generación de licencias no disponible" }, { status: 503 })
  }

  if (!isAdminSecretValid(request.headers.get(ADMIN_SECRET_HEADER))) {
    return NextResponse.json({ error: "Clave de administrador incorrecta" }, { status: 401 })
  }

  const body: unknown = await request.json().catch(() => null)
  const parsed = generateLicenseInputSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Datos de licencia inválidos" },
      { status: 400 }
    )
  }

  try {
    const license = await generateLicense(parsed.data)
    return NextResponse.json(license)
  } catch (error) {
    console.error("Error generating license:", error)
    return NextResponse.json(
      { error: "Error interno al generar la licencia" },
      { status: 500 }
    )
  }
}
