import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'dev/lib/utils'
import * as React from 'react'

const buttonVariants = cva(
  'cursor-pointer font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    defaultVariants: {
      size: 'sm',
      variant: 'default',
    },
    variants: {
      size: {
        default: 'h-9 px-4 py-2 rounded-md',
        icon: 'size-9',
        lg: 'h-11 px-6 font-medium text-base',
        sm: 'h-8 px-3 rounded-full text-sm',
      },
      variant: {
        default: 'bg-primary text-primary-foreground hover:brightness-95',
        destructive: 'bg-destructive text-destructive-foreground shadow-md hover:bg-destructive/90',
        ghost: 'hover:bg-foreground/5 text-foreground/75 hover:text-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
        neutral: 'bg-foreground text-background hover:brightness-95',
        outline:
          'shadow-sm text-foreground shadow-black/15 border border-transparent bg-background ring-1 ring-foreground/10 duration-200 hover:bg-muted/50',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
      },
    },
  },
)

export interface ButtonProps
  extends Omit<ButtonPrimitive.Props, 'className'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
  className?: string
}

const Button = ({
  asChild = false,
  className,
  ref,
  render,
  size,
  variant,
  ...props
}: { ref?: React.RefObject<HTMLElement | null> } & ButtonProps) => {
  return (
    <ButtonPrimitive
      className={cn(buttonVariants({ className, size, variant }))}
      data-size={size ?? 'sm'}
      data-slot="button"
      data-variant={variant ?? 'default'}
      ref={ref}
      render={asChild ? <Slot /> : render}
      {...props}
    />
  )
}
Button.displayName = 'Button'

export { Button, buttonVariants }
