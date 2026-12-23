import { NextRequest, NextResponse } from "next/server"
import { hasAccessSession } from "@/lib/access"
import { ADMIN_SECRET_HEADER, isAdminSecretValid } from "@/lib/admin-secret"
import { LicenseGenerationError, reissueLicense } from "@/lib/license"
import { reissueLicenseInputSchema } from "@/lib/license-types"

export async function POST(request: NextRequest) {
  if (!(await hasAccessSession())) {
    return NextResponse.json({ error: "Acceso no autorizado" }, { status: 401 })
  }

  if (!process.env.LICENSE_ADMIN_SECRET) {
    return NextResponse.json({ error: "Generación de licencias no disponible" }, { status: 503 })
  }

  if (!isAdminSecretValid(request.headers.get(ADMIN_SECRET_HEADER))) {
    return NextResponse.json({ error: "Clave de administrador incorrecta" }, { status: 401 })
  }

  const body: unknown = await request.json().catch(() => null)
  const parsed = reissueLicenseInputSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Datos de licencia inválidos" },
      { status: 400 }
    )
  }

  try {
    const license = await reissueLicense(parsed.data)
    return NextResponse.json(license)
  } catch (error) {
    if (error instanceof LicenseGenerationError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error("Error reissuing license:", error)
    return NextResponse.json(
      { error: "Error interno al reemitir la licencia" },
      { status: 500 }
    )
  }
}
