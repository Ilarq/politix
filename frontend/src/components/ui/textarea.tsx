import * as React from "react"

import { cn } from "@/lib/utils"
import { handleTextareaEnterSubmit } from "@/lib/keyboard-submit"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /**
   * When true (default): Enter submits the nearest `<form>` (or `onEnterSubmit` if not in a form);
   * Shift+Enter inserts a newline.
   */
  submitOnEnter?: boolean
  /** When not inside a form, or to force a custom submit action */
  onEnterSubmit?: () => void
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, submitOnEnter = true, onEnterSubmit, onKeyDown, ...props }, ref) => {
    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      onKeyDown?.(e)
      if (e.defaultPrevented || !submitOnEnter) return
      handleTextareaEnterSubmit(e, onEnterSubmit)
    }
    return (
      <textarea
        className={cn(
          "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
        onKeyDown={handleKeyDown}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
