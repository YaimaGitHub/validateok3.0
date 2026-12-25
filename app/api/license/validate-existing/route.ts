import { NextRequest, NextResponse } from "next/server"
import { hasAccessSession } from "@/lib/access"
import { validateExistingLicense } from "@/lib/license"
import { validateExistingLicenseInputSchema } from "@/lib/license-types"

export async function POST(request: NextRequest) {
  if (!(await hasAccessSession())) {
    return NextResponse.json({ isValid: false, message: "Acceso no autorizado" }, { status: 401 })
  }

  const body: unknown = await request.json().catch(() => null)
  const parsed = validateExistingLicenseInputSchema.safeParse(body)

  if (!parsed.success) {
    return NextResponse.json(
      { isValid: false, message: parsed.error.issues[0]?.message ?? "Datos de licencia inválidos" },
      { status: 400 }
    )
  }

  try {
    const result = await validateExistingLicense(parsed.data)
    return NextResponse.json(result)
  } catch (error) {
    console.error("Error validating existing license:", error)
    return NextResponse.json(
      { isValid: false, message: "Error interno al validar la licencia" },
      { status: 500 }
    )
  }
}
