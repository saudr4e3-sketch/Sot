import React from 'react'
import clsx from 'clsx'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  clickable?: boolean
}

// Graphics step 1: light cream surface, gold-beige frame,
// 22px corners, soft warm shadow, gentle lift on hover.
const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ children, className, clickable = false, ...props }, ref) => (
    <div
      className={clsx(
        'bg-[#12275A] border-[3px] border-[#06122E] rounded-[24px] shadow-card transition-all duration-200 hover:border-[#FFC800] hover:shadow-card-hover hover:-rotate-[0.6deg]',
        clickable && 'cursor-pointer hover:-translate-y-1',
        className
      )}
      ref={ref}
      {...props}
    >
      {children}
    </div>
  )
)

Card.displayName = 'Card'

export default Card
