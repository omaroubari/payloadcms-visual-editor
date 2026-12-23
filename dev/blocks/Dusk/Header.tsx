'use client'

import { Button } from '@/components/ui/button'
import { X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { Logo } from './Logo'

const menuItems = [
  { name: 'Product', href: '#product' },
  { name: 'Solutions', href: '#solutions' },
  { name: 'Pricing', href: '#pricing' },
  { name: 'Company', href: '#company' },
]

export function HeroHeader() {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    const desktop = window.matchMedia('(min-width: 64rem)')
    const close = () => setOpen(false)
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close()
        toggle.current?.focus()
      }
    }
    desktop.addEventListener('change', close)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      desktop.removeEventListener('change', close)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <header>
      <nav
        aria-label="Main"
        className="bg-background fixed inset-x-0 top-0 z-20 max-h-dvh overflow-y-auto"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-12 px-6 py-5">
          <Link aria-label="Tailark home" href="/home" onClick={() => setOpen(false)}>
            <Logo className="w-auto" uniColor />
          </Link>
          <button
            aria-controls="site-menu"
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="relative flex size-6 cursor-pointer flex-col items-center justify-center gap-[7px] after:absolute after:-inset-3 lg:hidden"
            onClick={() => setOpen(!open)}
            ref={toggle}
            type="button"
          >
            {open ? (
              <X aria-hidden />
            ) : (
              <>
                <span className="bg-foreground h-0.5 w-4.5 rounded-full" />
                <span className="bg-foreground h-0.5 w-4.5 rounded-full" />
              </>
            )}
          </button>
          <div
            className="w-full space-y-8 max-lg:data-[open=false]:hidden pt-6 pb-4 lg:flex lg:w-auto lg:flex-1 lg:items-center lg:justify-between lg:space-y-0 lg:py-0"
            data-open={open}
            id="site-menu"
          >
            <ul className="lg:flex lg:gap-8">
              {menuItems.map((item) => (
                <li key={item.href}>
                  <Link
                    className="lg:text-muted-foreground hover:text-foreground block py-3 text-2xl font-medium duration-150 lg:py-0 lg:text-sm lg:font-normal"
                    href={item.href}
                    onClick={() => setOpen(false)}
                  >
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                className="bg-white/5"
                nativeButton={false}
                render={
                  <Link href="/admin/login" onClick={() => setOpen(false)}>
                    Login
                  </Link>
                }
                size="sm"
                variant="outline"
              />
              <Button
                nativeButton={false}
                render={
                  <Link href="#pricing" onClick={() => setOpen(false)}>
                    Sign Up
                  </Link>
                }
                size="sm"
              />
            </div>
          </div>
        </div>
      </nav>
    </header>
  )
}
