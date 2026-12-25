import type { Metadata } from 'next'
import { Share_Tech_Mono } from 'next/font/google'
import { ThemeProvider } from '@/components/theme-provider'
import { MatrixRain } from '@/components/matrix-rain'
import { ThemeToggle } from '@/components/theme-toggle'
import { ManifestoToggle } from '@/components/manifesto-toggle'
import { ManifestoBroadcast } from '@/components/manifesto-broadcast'
import { BrandSpotlight } from '@/components/brand-spotlight'
import { HackerMusic } from '@/components/hacker/hacker-music'
import { BootSequence } from '@/components/hacker/boot-sequence'
import { BreachFx } from '@/components/hacker/breach-fx'
import { HudFrame } from '@/components/hacker/hud-frame'
import './globals.css'

const shareTechMono = Share_Tech_Mono({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-share-tech',
})

export const metadata: Metadata = {
  title: 'Sistema de Licencias UPLINK',
  description: 'Generador y validador de licencias compatible con UPLINK POS',
  generator: 'v0.app',
  applicationName: 'UPLINK Licencias',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className={`bg-background ${shareTechMono.variable}`} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          <MatrixRain />
          <HudFrame />
          <div className="relative z-10">{children}</div>
          <ThemeToggle />
          <ManifestoToggle />
          <HackerMusic />
          <ManifestoBroadcast />
          <BrandSpotlight />
          <BreachFx />
          <BootSequence />
        </ThemeProvider>
      </body>
    </html>
  )
}
