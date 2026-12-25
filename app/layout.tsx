import type { Metadata } from 'next'
import { Share_Tech_Mono } from 'next/font/google'
import { ThemeProvider } from '@/components/theme-provider'
import { MatrixRain } from '@/components/matrix-rain'
import { ThemeToggle } from '@/components/theme-toggle'
import { ManifestoToggle } from '@/components/manifesto-toggle'
import { ManifestoBroadcast } from '@/components/manifesto-broadcast'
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
          <div className="relative z-10">{children}</div>
          <ThemeToggle />
          <ManifestoToggle />
          <ManifestoBroadcast />
        </ThemeProvider>
      </body>
    </html>
  )
}
