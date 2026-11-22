import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'tactile-btn inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-sans font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09090B] dark:focus-visible:ring-[#B8FF00] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        lime: 'bg-[#B8FF00] text-[#09090B] border-1.5 border-[#09090B]/20 hover:bg-[#A6E600] shadow-sm',
        default:
          'bg-[#09090B] text-[#F8FAFC] hover:bg-[#1E293B] dark:bg-[#F8FAFC] dark:text-[#09090B] dark:hover:bg-[#E2E4E9]',
        outline:
          'border-1.5 border-[#E2E4E9] dark:border-[#242832] bg-[#FFFFFF] dark:bg-[#131519] text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#FAF8F5] dark:hover:bg-[#1C1F26]',
        ghost:
          'text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#E2E4E9]/50 dark:hover:bg-[#242832]/60',
        destructive:
          'bg-rose-50 text-rose-800 border-1.5 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800/70',
      },
      size: {
        default: 'min-h-[44px] px-4 py-2 text-[16px]',
        sm: 'min-h-[38px] px-3 py-1.5 text-[15px]',
        lg: 'min-h-[52px] px-6 py-3 text-[17px]',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = 'Button';
