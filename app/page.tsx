import { cookies } from "next/headers"
import { AccessGate } from "@/components/access/access-gate"
import LicenseGenerator from "@/components/license-generator"
import { ACCESS_COOKIE_NAME, hasValidAccessToken } from "@/lib/access"

export default async function Page() {
  const cookieStore = await cookies()
  const isAuthorized = hasValidAccessToken(cookieStore.get(ACCESS_COOKIE_NAME)?.value)

  return isAuthorized ? <LicenseGenerator /> : <AccessGate />
}
