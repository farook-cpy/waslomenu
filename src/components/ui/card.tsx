import * as React from 'react';
import { cn } from '../../lib/utils';

export const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-xl border-1.5 border-[#E2E4E9] bg-[#FFFFFF] text-[#0F172A] dark:border-[#242832] dark:bg-[#131519] dark:text-[#F8FAFC]',
      className
    )}
    {...props}
  />
));
Card.displayName = 'Card';
