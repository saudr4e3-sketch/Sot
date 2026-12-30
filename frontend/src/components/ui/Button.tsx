import React from 'react'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'tertiary' | 'danger' | 'success'
  size?: 'sm' | 'md' | 'lg'
  children?: React.ReactNode
  loading?: boolean
}

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'px-4 py-1.5 text-sm',
  md: 'px-6 py-2.5 text-base',
  lg: 'px-8 py-3.5 text-lg',
}

// Graphics step 1: gold capsule primary with a solid bottom edge,
// light secondary, emerald success. Same props and behaviour as before.
const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-gradient-to-b from-[#F7C65C] to-[#D99A2B] text-[#2B1A0E] border-2 border-[#B9822E] shadow-[0_4px_0_#8A5A14] hover:brightness-105 active:translate-y-[3px] active:shadow-[0_1px_0_#8A5A14]',
  secondary:
    'bg-[#FFF8E8] text-[#2B1A0E] border-2 border-[#D9C49A] shadow-[0_3px_0_rgba(43,26,14,0.18)] hover:border-[#B9822E] active:translate-y-[2px] active:shadow-[0_1px_0_rgba(43,26,14,0.18)]',
  tertiary: 'bg-transparent text-text-primary',
  danger:
    'bg-[#C63B2A] text-white border-2 border-[#9C2B1E] shadow-[0_4px_0_#7A2115] active:translate-y-[3px] active:shadow-[0_1px_0_#7A2115]',
  success:
    'bg-[#0E6B57] text-white border-2 border-[#0A5243] shadow-[0_4px_0_#073D31] hover:brightness-110 active:translate-y-[3px] active:shadow-[0_1px_0_#073D31]',
}

export default function Button({
  children,
  className = '',
  size = 'md',
  variant = 'primary',
  loading = false,
  ...props
}: ButtonProps) {
  const classes = `inline-flex items-center justify-center rounded-full font-extrabold transition-all duration-100 disabled:opacity-60 disabled:translate-y-0 disabled:shadow-none ${sizeClasses[size]} ${variantClasses[variant]} ${className}`

  return (
    <button {...props} disabled={loading || props.disabled} className={classes}>
      {loading ? '...' : children}
    </button>
  )
}
