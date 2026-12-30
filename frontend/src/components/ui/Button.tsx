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
  lg: 'px-8 py-4 text-xl',
}

// Graphics step 1: gold capsule primary with a solid bottom edge,
// light secondary, emerald success. Same props and behaviour as before.
const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-[#FFC800] text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] hover:brightness-105 hover:-rotate-1 active:translate-y-[4px] active:shadow-[0_2px_0_#06122E]',
  secondary:
    'bg-white text-[#0B1E4B] border-[3px] border-[#06122E] shadow-[0_5px_0_#06122E] hover:border-[#FF4D8D] active:translate-y-[3px] active:shadow-[0_2px_0_#06122E]',
  tertiary: 'bg-transparent text-text-primary',
  danger:
    'bg-[#FF4D8D] text-white border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] active:translate-y-[4px] active:shadow-[0_2px_0_#06122E]',
  success:
    'bg-[#22C55E] text-white border-[3px] border-[#06122E] shadow-[0_6px_0_#06122E] hover:brightness-110 active:translate-y-[4px] active:shadow-[0_2px_0_#06122E]',
}

export default function Button({
  children,
  className = '',
  size = 'md',
  variant = 'primary',
  loading = false,
  ...props
}: ButtonProps) {
  const classes = `inline-flex items-center justify-center rounded-full font-extrabold border-[3px] transition-all duration-100 disabled:opacity-60 disabled:translate-y-0 disabled:shadow-none ${sizeClasses[size]} ${variantClasses[variant]} ${className}`

  return (
    <button {...props} disabled={loading || props.disabled} className={classes}>
      {loading ? '...' : children}
    </button>
  )
}
