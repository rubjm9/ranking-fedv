import React from 'react'
import { Link, LinkProps } from 'react-router-dom'
import { cn } from '@/utils/cn'

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  accent: 'btn-accent',
  secondary: 'btn-secondary',
  outline: 'btn-outline',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
}

const SIZE: Record<ButtonSize, string> = { sm: 'btn-sm', md: '', lg: 'btn-lg' }

interface CommonProps {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Icono a la izquierda. */
  icon?: React.ComponentType<{ className?: string }>
  /** Icono a la derecha (p. ej. flecha de avance). */
  iconRight?: React.ComponentType<{ className?: string }>
  className?: string
  children?: React.ReactNode
}

export const buttonClasses = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) =>
  cn(VARIANT[variant], SIZE[size], className)

const Inner: React.FC<CommonProps> = ({ icon: Icon, iconRight: IconRight, children, size }) => {
  const iconCls = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'
  return (
    <>
      {Icon && <Icon className={cn(iconCls, 'shrink-0')} aria-hidden="true" />}
      {children}
      {IconRight && (
        <IconRight
          className={cn(iconCls, 'shrink-0 transition-transform duration-300 ease-out-expo group-hover:translate-x-0.5')}
          aria-hidden="true"
        />
      )}
    </>
  )
}

type ButtonProps = CommonProps & React.ButtonHTMLAttributes<HTMLButtonElement>

/** Botón del sistema de diseño. Para navegación usa `ButtonLink`. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', icon, iconRight, className, children, ...rest }, ref) => (
    <button ref={ref} type="button" className={cn('group', buttonClasses(variant, size, className))} {...rest}>
      <Inner icon={icon} iconRight={iconRight} size={size}>
        {children}
      </Inner>
    </button>
  )
)
Button.displayName = 'Button'

type ButtonLinkProps = CommonProps & Omit<LinkProps, 'className'>

export const ButtonLink: React.FC<ButtonLinkProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  className,
  children,
  ...rest
}) => (
  <Link className={cn('group', buttonClasses(variant, size, className))} {...rest}>
    <Inner icon={icon} iconRight={iconRight} size={size}>
      {children}
    </Inner>
  </Link>
)

export default Button
