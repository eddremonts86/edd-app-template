import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cn } from '@/shared/lib/utils'
import { buttonVariants } from './button-variants'

export type ButtonProps = Omit<ButtonPrimitive.Props, 'className'> & {
  className?: string
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'
  size?: 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg'
}

/**
 * Renders `type="button"` unless told otherwise, so a form's submit button needs
 * `type="submit"`. For a link that looks like a button, put `buttonVariants()`
 * on the link: this component would give it `role="button"`.
 */
function Button({ className, variant = 'default', size = 'default', ...props }: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button }
