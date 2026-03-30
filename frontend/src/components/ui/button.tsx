import * as React from 'react'
import { cn } from '@/lib/utils'

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'submit'
  size?: 'sm' | 'md' | 'lg'
}

/**
 * Universal submit actions: same dark blue as legacy feedback/settings submit and common blue focus rings.
 * Solid fill, white label, hover darkens (matches `bg-blue-600` / `hover:bg-blue-700` pattern site-wide).
 */
export const submitButtonSurfaceClassName =
  'border border-blue-600 bg-blue-600 text-white shadow-sm hover:bg-blue-700 hover:border-blue-700 focus-visible:ring-blue-500 dark:bg-blue-600 dark:border-blue-500 dark:text-white dark:hover:bg-blue-700'

/** Full classes for a default submit `<button>` (matches `Button variant="submit"`). */
export const submitButtonClassName = cn(
  'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ring-offset-background disabled:opacity-50 disabled:pointer-events-none',
  submitButtonSurfaceClassName
)

/** Square send / icon submit controls (discussions, etc.). Add `w-8 h-8` or `w-10 h-10`. */
export const submitIconButtonBaseClassName = cn(
  'inline-flex items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ring-offset-background disabled:opacity-50 disabled:pointer-events-none p-0 shrink-0 text-white',
  submitButtonSurfaceClassName
)

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        className={cn(
          'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ring-offset-background disabled:opacity-50 disabled:pointer-events-none',
          {
            'bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring': variant === 'primary',
            'bg-secondary text-secondary-foreground hover:bg-secondary/80 focus-visible:ring-ring': variant === 'secondary',
            'border border-input hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring': variant === 'outline',
            'hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring': variant === 'ghost',
            [submitButtonSurfaceClassName]: variant === 'submit',
            'h-9 px-4 py-2': size === 'sm',
            'h-10 px-6 py-3': size === 'md',
            'h-11 px-8 py-4': size === 'lg',
          },
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export { Button }
