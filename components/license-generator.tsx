import { CheckCircle2, Crown, Database, Key, Lock, LogOut } from "lucide-react"
import { logoutAction } from "@/lib/access-actions"
import { BrandMark } from "@/components/brand-mark"
import { HudTicker } from "@/components/hacker/hud-ticker"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { GenerateLicenseForm } from "@/components/license/generate-license-form"
import { GenerateVipLicenseForm } from "@/components/license/generate-vip-license-form"
import { LicenseFormatCard } from "@/components/license/license-format-card"
import { MasterPasswordHashForm } from "@/components/license/master-password-form"
import { ValidateExistingLicenseForm } from "@/components/license/validate-existing-license-form"
import { ValidateLicenseForm } from "@/components/license/validate-license-form"

export default function LicenseGenerator() {
  return (
    <div className="min-h-screen bg-console">
      <header className="sticky top-0 z-10 border-b border-border/70 surface-glass header-scan">
        <HudTicker />
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 pb-5 pt-4 md:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <BrandMark className="h-12 w-12" />
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl md:text-2xl">
                <span className="glitch cursor-blink" data-text="UPLINK_LICENSES">
                  UPLINK_LICENSES
                </span>
              </h1>
              <p className="text-xs text-muted-foreground sm:text-sm">
                <span className="text-primary">root@uplink</span>:~$ genera y valida licencias UPLINK POS
              </p>
              <p className="hidden items-center gap-2 text-[0.68rem] uppercase tracking-[0.18em] text-muted-foreground sm:flex">
                <span className="status-dot" aria-hidden="true" />
                shell v3.0 · canal cifrado · nodo licencias
              </p>
            </div>
          </div>
          <form action={logoutAction}>
            <Button type="submit" variant="outline" size="sm">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Salir
            </Button>
          </form>
        </div>
      </header>

      <main className="animate-fade-up mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        <Tabs defaultValue="generate" className="w-full">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl bg-muted/70 p-1 sm:grid-cols-3 lg:grid-cols-5">
            <TabsTrigger
              value="generate"
              className="license-tab flex h-auto min-h-12 flex-col items-center justify-center gap-1 px-2 py-2 text-[0.68rem] leading-tight whitespace-normal sm:text-xs"
              aria-label="Generar licencia existente"
            >
              <Key className="h-4 w-4" aria-hidden="true" />
              <span>Generar licencia existente</span>
            </TabsTrigger>
            <TabsTrigger
              value="vip"
              className="license-tab license-tab-vip flex h-auto min-h-12 flex-col items-center justify-center gap-1 px-2 py-2 text-[0.68rem] leading-tight whitespace-normal sm:text-xs"
              aria-label="Generar licencia VIP"
            >
              <Crown className="h-4 w-4" aria-hidden="true" />
              <span>Generar licencia VIP</span>
            </TabsTrigger>
            <TabsTrigger
              value="validate"
              className="license-tab flex h-auto min-h-12 flex-col items-center justify-center gap-1 px-2 py-2 text-[0.68rem] leading-tight whitespace-normal sm:text-xs"
              aria-label="Validar licencia"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Validar licencia</span>
            </TabsTrigger>
            <TabsTrigger
              value="existing"
              className="license-tab flex h-auto min-h-12 flex-col items-center justify-center gap-1 px-2 py-2 text-[0.68rem] leading-tight whitespace-normal sm:text-xs"
              aria-label="Validar licencia existente"
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              <span>Validar existente</span>
            </TabsTrigger>
            <TabsTrigger
              value="master"
              className="license-tab col-span-2 flex h-auto min-h-12 flex-col items-center justify-center gap-1 px-2 py-2 text-[0.68rem] leading-tight whitespace-normal sm:col-span-1 sm:text-xs"
              aria-label="MASTER_PASSWORD_HASH"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>MASTER_PASSWORD_HASH</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="generate" className="tab-enter mt-6">
            <GenerateLicenseForm />
          </TabsContent>

          <TabsContent value="vip" className="tab-enter mt-6">
            <GenerateVipLicenseForm />
          </TabsContent>

          <TabsContent value="validate" className="tab-enter mt-6">
            <ValidateLicenseForm />
          </TabsContent>

          <TabsContent value="existing" className="tab-enter mt-6">
            <ValidateExistingLicenseForm />
          </TabsContent>

          <TabsContent value="master" className="tab-enter mt-6">
            <MasterPasswordHashForm />
          </TabsContent>
        </Tabs>

        <LicenseFormatCard />
      </main>
    </div>
  )
}
