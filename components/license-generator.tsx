import { LogOut } from "lucide-react"
import { logoutAction } from "@/lib/access-actions"
import { BrandMark } from "@/components/brand-mark"
import { HudTicker } from "@/components/hacker/hud-ticker"
import { Button } from "@/components/ui/button"
import { LicenseFormatCard } from "@/components/license/license-format-card"
import { LicenseSectionTabs } from "@/components/license/license-section-tabs"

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
        <LicenseSectionTabs />

        <LicenseFormatCard />
      </main>
    </div>
  )
}
