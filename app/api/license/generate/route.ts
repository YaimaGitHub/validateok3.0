import { NextRequest, NextResponse } from "next/server"
import { generateLicense } from "@/lib/license"
import { generateLicenseInputSchema } from "@/lib/license-types"

export async function POST(request: NextRequest) {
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
