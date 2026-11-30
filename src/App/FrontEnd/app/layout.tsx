import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { DM_Sans } from 'next/font/google'
import './globals.css'

const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' })

export const metadata: Metadata = {
  title: 'ZU — Student Wellbeing',
  description:
    'ZU is a calm, private space for university students to find support, book counseling appointments, and track their mood.',
  generator: 'v0.app',
  icons: {
    icon: '/Icon-zu.png',
    apple: '/Icon-zu.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f6fbfb',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} bg-background`}>
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
