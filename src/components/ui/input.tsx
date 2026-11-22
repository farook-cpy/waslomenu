import * as React from 'react';
import { cn } from '../../lib/utils';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        'flex min-h-[44px] w-full rounded-lg border-1.5 border-[#E2E4E9] bg-[#FFFFFF] px-3.5 py-2 text-[16px] text-[#0F172A] placeholder:text-[#475569]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09090B] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#242832] dark:bg-[#0B0C0E] dark:text-[#F8FAFC] dark:placeholder:text-[#94A3B8]/70 dark:focus-visible:ring-[#B8FF00]',
        className
      )}
      {...props}
    />
  )
);
Input.displayName = 'Input';
