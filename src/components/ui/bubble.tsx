import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

function BubbleGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="bubble-group"
      className={cn('flex min-w-0 flex-col gap-2', className)}
      {...props}
    />
  );
}

const bubbleVariants = cva(
  'group/bubble relative flex w-fit max-w-[85%] min-w-0 flex-col gap-1 group-data-[align=end]/message:self-end data-[align=end]:self-end',
  {
    variants: {
      variant: {
        default:
          '[&>[data-slot=bubble-content]]:bg-[#09090B] [&>[data-slot=bubble-content]]:text-[#FFFFFF] dark:[&>[data-slot=bubble-content]]:bg-[#F8FAFC] dark:[&>[data-slot=bubble-content]]:text-[#09090B]',
        secondary:
          '[&>[data-slot=bubble-content]]:bg-[#FFFFFF] [&>[data-slot=bubble-content]]:text-[#0F172A] [&>[data-slot=bubble-content]]:border-[#E5E5DF] dark:[&>[data-slot=bubble-content]]:bg-[#131519] dark:[&>[data-slot=bubble-content]]:text-[#F8FAFC] dark:[&>[data-slot=bubble-content]]:border-[#242832]',
        muted:
          '[&>[data-slot=bubble-content]]:bg-[#EFEFE9] [&>[data-slot=bubble-content]]:text-[#0F172A] dark:[&>[data-slot=bubble-content]]:bg-[#1C1F26] dark:[&>[data-slot=bubble-content]]:text-[#F8FAFC]',
        tinted:
          '[&>[data-slot=bubble-content]]:bg-[#B8FF00]/25 [&>[data-slot=bubble-content]]:text-[#09090B] [&>[data-slot=bubble-content]]:border-[#B8FF00]/50 dark:[&>[data-slot=bubble-content]]:bg-[#B8FF00]/15 dark:[&>[data-slot=bubble-content]]:text-[#F8FAFC]',
        outline:
          '[&>[data-slot=bubble-content]]:border-[#E2E4E9] [&>[data-slot=bubble-content]]:bg-[#FFFFFF] dark:[&>[data-slot=bubble-content]]:border-[#242832] dark:[&>[data-slot=bubble-content]]:bg-[#131519]',
        ghost:
          'max-w-full [&>[data-slot=bubble-content]]:rounded-none [&>[data-slot=bubble-content]]:border-none [&>[data-slot=bubble-content]]:bg-transparent [&>[data-slot=bubble-content]]:p-0',
        destructive:
          '[&>[data-slot=bubble-content]]:bg-rose-50 [&>[data-slot=bubble-content]]:text-rose-800 [&>[data-slot=bubble-content]]:border-rose-200 dark:[&>[data-slot=bubble-content]]:bg-rose-950/60 dark:[&>[data-slot=bubble-content]]:text-rose-200',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

function Bubble({
  variant = 'default',
  align = 'start',
  className,
  ...props
}: React.ComponentProps<'div'> &
  VariantProps<typeof bubbleVariants> & {
    align?: 'start' | 'end';
  }) {
  return (
    <div
      data-slot="bubble"
      data-variant={variant}
      data-align={align}
      className={cn(bubbleVariants({ variant }), className)}
      {...props}
    />
  );
}

function BubbleContent({
  asChild = false,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot : 'div';

  return (
    <Comp
      data-slot="bubble-content"
      className={cn(
        'w-fit max-w-full min-w-0 overflow-hidden rounded-2xl border border-transparent px-3.5 py-2.5 text-[14px] leading-relaxed break-words shadow-sm',
        className
      )}
      {...props}
    />
  );
}

const bubbleReactionsVariants = cva(
  'absolute z-10 flex w-fit shrink-0 items-center justify-center gap-1 rounded-full bg-[#FFFFFF] px-2 py-0.5 text-xs shadow-sm ring-2 ring-[#EFEFE9] dark:bg-[#131519] dark:ring-[#0B0C0E]',
  {
    variants: {
      side: {
        top: 'top-0 -translate-y-3/4',
        bottom: 'bottom-0 translate-y-3/4',
      },
      align: {
        start: 'left-3',
        end: 'right-3',
      },
    },
    defaultVariants: {
      side: 'bottom',
      align: 'end',
    },
  }
);

function BubbleReactions({
  side = 'bottom',
  align = 'end',
  className,
  ...props
}: React.ComponentProps<'div'> & {
  align?: 'start' | 'end';
  side?: 'top' | 'bottom';
}) {
  return (
    <div
      data-slot="bubble-reactions"
      data-align={align}
      data-side={side}
      className={cn(bubbleReactionsVariants({ side, align }), className)}
      {...props}
    />
  );
}

export { BubbleGroup, Bubble, BubbleContent, BubbleReactions };
