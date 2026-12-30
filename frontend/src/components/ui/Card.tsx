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
        'bg-[#FFF8E8] border-2 border-[#D9C49A] rounded-[22px] shadow-card transition-all duration-200 hover:border-[#B9822E] hover:shadow-card-hover',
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
