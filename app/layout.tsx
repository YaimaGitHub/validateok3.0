import type { Metadata } from 'next'
import { ThemeProvider } from '@/components/theme-provider'
import { MatrixRain } from '@/components/matrix-rain'
import { ThemeToggle } from '@/components/theme-toggle'
import './globals.css'

export const metadata: Metadata = {
  title: 'Sistema de Licencias UPLINK',
  description: 'Generador y validador de licencias compatible con UPLINK POS',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className="bg-background" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          <MatrixRain />
          <div className="relative z-10">{children}</div>
          <ThemeToggle />
        </ThemeProvider>
      </body>
    </html>
  )
}
