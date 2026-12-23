import { CheckCircle2, Database, Key, Lock, LogOut } from "lucide-react"
import { logoutAction } from "@/lib/access-actions"
import { BrandMark } from "@/components/brand-mark"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { GenerateLicenseForm } from "@/components/license/generate-license-form"
import { LicenseFormatCard } from "@/components/license/license-format-card"
import { MasterPasswordHashForm } from "@/components/license/master-password-form"
import { ValidateExistingLicenseForm } from "@/components/license/validate-existing-license-form"
import { ValidateLicenseForm } from "@/components/license/validate-license-form"

export default function LicenseGenerator() {
  return (
    <div className="min-h-screen bg-console">
      <header className="sticky top-0 z-10 border-b border-border/70 surface-glass header-scan">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-5 md:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <BrandMark className="h-11 w-11" />
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl md:text-2xl">
                <span className="glitch cursor-blink" data-text="UPLINK_LICENSES">
                  UPLINK_LICENSES
                </span>
              </h1>
              <p className="text-xs text-muted-foreground sm:text-sm">
                <span className="text-primary">root@uplink</span>:~$ genera y valida licencias UPLINK POS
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
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl bg-muted/70 p-1 lg:h-12 lg:grid-cols-4">
            <TabsTrigger
              value="generate"
              className="license-tab flex h-10 items-center gap-2 lg:h-[calc(100%-1px)]"
              aria-label="Generar licencia"
            >
              <Key className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Generar licencia</span>
            </TabsTrigger>
            <TabsTrigger
              value="validate"
              className="license-tab flex h-10 items-center gap-2 lg:h-[calc(100%-1px)]"
              aria-label="Validar licencia"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Validar licencia</span>
            </TabsTrigger>
            <TabsTrigger
              value="existing"
              className="license-tab flex h-10 items-center gap-2 lg:h-[calc(100%-1px)]"
              aria-label="Validar licencia existente"
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Validar existente</span>
            </TabsTrigger>
            <TabsTrigger
              value="master"
              className="license-tab flex h-10 items-center gap-2 lg:h-[calc(100%-1px)]"
              aria-label="MASTER_PASSWORD_HASH"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">MASTER_PASSWORD_HASH</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="generate" className="mt-6">
            <GenerateLicenseForm />
          </TabsContent>

          <TabsContent value="validate" className="mt-6">
            <ValidateLicenseForm />
          </TabsContent>

          <TabsContent value="existing" className="mt-6">
            <ValidateExistingLicenseForm />
          </TabsContent>

          <TabsContent value="master" className="mt-6">
            <MasterPasswordHashForm />
          </TabsContent>
        </Tabs>

        <LicenseFormatCard />
      </main>
    </div>
  )
}
