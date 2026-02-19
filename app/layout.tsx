import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Förderkarte Deutschland',
  description: 'Interaktive Karte der EU-Strukturfonds in Deutschland',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="de">
      <body className="bg-background">
        {children}
      </body>
    </html>
  )
}