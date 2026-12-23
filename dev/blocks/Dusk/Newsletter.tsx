'use client'

import { Button } from '@/components/ui/button'
import { useId, useState } from 'react'

export function Newsletter() {
  const emailId = useId()
  const [submitted, setSubmitted] = useState(false)

  return (
    <form
      className="mt-12 w-full max-w-xs"
      method="dialog"
      onSubmit={(event) => {
        event.preventDefault()
        setSubmitted(true)
      }}
    >
      <div className="space-y-2.5">
        <label className="block text-sm font-medium" htmlFor={emailId}>
          Subscribe to our newsletter
        </label>
        <input
          aria-describedby={`${emailId}-status`}
          aria-label="Subscribe to our newsletter"
          autoComplete="email"
          className="placeholder:text-muted-foreground focus-visible:ring-ring h-9 w-full rounded-full border bg-white/5 px-3 text-sm outline-none focus-visible:ring-2"
          id={emailId}
          onChange={() => setSubmitted(false)}
          placeholder="Your email"
          required
          type="email"
        />
      </div>
      <Button className="mt-3" size="sm" type="submit">
        Subscribe
      </Button>
      <p className="text-muted-foreground mt-3 text-xs" id={`${emailId}-status`} role="status">
        {submitted
          ? 'Demo only. Your email stayed on this device and no subscription was created.'
          : null}
      </p>
    </form>
  )
}
