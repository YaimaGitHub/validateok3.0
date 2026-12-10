import { CheckCircle2, Key, Lock, LogOut, Shield } from "lucide-react"
import { logoutAction } from "@/lib/access-actions"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { GenerateLicenseForm } from "@/components/license/generate-license-form"
import { LicenseFormatCard } from "@/components/license/license-format-card"
import { MasterPasswordHashForm } from "@/components/license/master-password-form"
import { ValidateLicenseForm } from "@/components/license/validate-license-form"

export default function LicenseGenerator() {
  return (
    <div className="min-h-screen bg-console">
      <header className="sticky top-0 z-10 border-b border-border/70 surface-glass">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-5 md:px-8">
          <div className="flex min-w-0 items-center gap-4">
            <div className="brand-mark flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-foreground md:text-2xl">
                Sistema de Licencias UPLINK
              </h1>
              <p className="text-sm text-muted-foreground">
                Genera y valida licencias compatibles con el sistema UPLINK POS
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
          <TabsList className="grid h-12 w-full grid-cols-3 rounded-xl bg-muted/70 p-1">
            <TabsTrigger value="generate" className="flex items-center gap-2">
              <Key className="h-4 w-4" aria-hidden="true" />
              Generar licencia
            </TabsTrigger>
            <TabsTrigger value="validate" className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Validar licencia
            </TabsTrigger>
            <TabsTrigger value="master" className="flex items-center gap-2">
              <Lock className="h-4 w-4" aria-hidden="true" />
              MASTER_PASSWORD_HASH
            </TabsTrigger>
          </TabsList>

          <TabsContent value="generate" className="mt-6">
            <GenerateLicenseForm />
          </TabsContent>

          <TabsContent value="validate" className="mt-6">
            <ValidateLicenseForm />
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
