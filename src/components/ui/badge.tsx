'use client'

import { mergeProps } from '@base-ui/react/merge-props'
import { useRender } from '@base-ui/react/use-render'
import { cn } from '@/shared/lib/utils'
import { badgeVariants, type BadgeVariantProps } from './badge-variants'

export type BadgeProps = useRender.ComponentProps<'div'> &
  BadgeVariantProps & {
    variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info'
  }

function Badge({ className, variant, render, ...props }: BadgeProps) {
  return useRender({
    defaultTagName: 'div',
    render,
    props: mergeProps<'div'>({ className: cn(badgeVariants({ variant }), className) }, props),
  })
}

export { Badge }
