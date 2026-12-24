import { cva, type VariantProps } from "class-variance-authority"
import { twMerge } from "tailwind-merge"
import type { ComponentProps } from "react"
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-emerald-500",
  {
    variants: {
      variant: { default: "primary", outline: "outline-btn", ghost: "ghost" },
      size: { default: "h-10 px-4", sm: "h-8 px-3", icon: "size-10" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
)
export function Button({
  className,
  variant,
  size,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof styles>) {
  return (
    <button data-slot="button" className={twMerge(styles({ variant, size }), className)} {...props} />
  )
}
