import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import { Spinner } from './Spinner'
import { buttonClasses } from './buttonStyles'

const iconSize = (size) => (size === 'lg' ? 'size-5' : 'size-4.5')

function Content({ icon, iconRight, size, children }) {
  return (
    <>
      {icon && <Icon name={icon} className={iconSize(size)} />}
      {children}
      {iconRight && <Icon name={iconRight} className={iconSize(size)} />}
    </>
  )
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  isLoading = false,
  loadingText,
  className = '',
  type = 'button',
  disabled,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={buttonClasses({ variant, size, className })}
      {...props}
    >
      {isLoading ? (
        <>
          <Spinner className="size-4" />
          {loadingText ?? children}
        </>
      ) : (
        <Content icon={icon} iconRight={iconRight} size={size}>
          {children}
        </Content>
      )}
    </button>
  )
}

/** A router link that looks like a button. */
export function ButtonLink({ to, children, variant = 'primary', size = 'md', icon, iconRight, className = '', ...props }) {
  return (
    <Link to={to} className={buttonClasses({ variant, size, className })} {...props}>
      <Content icon={icon} iconRight={iconRight} size={size}>
        {children}
      </Content>
    </Link>
  )
}
