import * as React from 'react';
import * as SwitchPrimitives from '@radix-ui/react-switch';
import { cn } from '../../lib/utils';

export const Switch = React.forwardRef<
  React.ElementRef<typeof SwitchPrimitives.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitives.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitives.Root
    className={cn(
      'peer inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-1.5 border-[#E2E4E9] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#09090B] disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-[#09090B]/20 data-[state=checked]:bg-[#B8FF00] data-[state=unchecked]:bg-[#E2E4E9] dark:border-[#242832] dark:data-[state=unchecked]:bg-[#242832]',
      className
    )}
    {...props}
    ref={ref}
  >
    <SwitchPrimitives.Thumb
      className={cn(
        'pointer-events-none block h-6 w-6 rounded-full bg-[#09090B] shadow-sm transition-transform data-[state=checked]:translate-x-7 data-[state=unchecked]:translate-x-0.5 dark:bg-[#F8FAFC] dark:data-[state=checked]:bg-[#09090B]'
      )}
    />
  </SwitchPrimitives.Root>
));
Switch.displayName = SwitchPrimitives.Root.displayName;
