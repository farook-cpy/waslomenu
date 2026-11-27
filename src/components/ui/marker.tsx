import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const markerVariants = cva(
  'group/marker relative flex min-h-4 w-full items-center gap-2 text-left text-xs font-medium text-[#64748B] dark:text-[#94A3B8]',
  {
    variants: {
      variant: {
        default: '',
        separator:
          'before:mr-2 before:h-px before:min-w-0 before:flex-1 before:bg-[#E2E4E9] dark:before:bg-[#242832] after:ml-2 after:h-px after:min-w-0 after:flex-1 after:bg-[#E2E4E9] dark:after:bg-[#242832]',
        border: 'border-b border-[#E2E4E9] pb-2 dark:border-[#242832]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

function Marker({
  className,
  variant = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'div'> &
  VariantProps<typeof markerVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : 'div';

  return (
    <Comp
      data-slot="marker"
      data-variant={variant}
      className={cn(markerVariants({ variant, className }))}
      {...props}
    />
  );
}

function MarkerIcon({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="marker-icon"
      aria-hidden="true"
      className={cn('h-4 w-4 shrink-0 inline-flex items-center justify-center', className)}
      {...props}
    />
  );
}

function MarkerContent({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="marker-content"
      className={cn('min-w-0 break-words', className)}
      {...props}
    />
  );
}

export { Marker, MarkerIcon, MarkerContent, markerVariants };
