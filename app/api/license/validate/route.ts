import { NextRequest, NextResponse } from "next/server"
import { hasAccessSession } from "@/lib/access"
import { validateLicense } from "@/lib/license"
import { validateLicenseInputSchema } from "@/lib/license-types"

export async function POST(request: NextRequest) {
  if (!(await hasAccessSession())) {
    return NextResponse.json({ isValid: false, message: "Acceso no autorizado" }, { status: 401 })
  }

  const body: unknown = await request.json().catch(() => null)
  const parsed = validateLicenseInputSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { isValid: false, message: parsed.error.issues[0]?.message ?? "Clave de licencia requerida" },
      { status: 400 }
    )
  }

  try {
    const result = await validateLicense(parsed.data.licenseKey)
    return NextResponse.json(result)
  } catch (error) {
    console.error("Error validating license:", error)
    return NextResponse.json(
      { isValid: false, message: "Error interno al validar la licencia" },
      { status: 500 }
    )
  }
}
