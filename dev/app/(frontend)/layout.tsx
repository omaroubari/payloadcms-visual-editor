import type { ReactNode } from 'react'

import { Geist, Geist_Mono, Inter } from 'next/font/google'

import './styles.css'

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-sans',
})

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

type Props = {
  children: ReactNode
}

export default function FrontendLayout({ children }: Props) {
  return (
    <html className={`${geist.className} ${inter.variable} ${mono.variable}`} lang="en">
      <body>{children}</body>
    </html>
  )
}
