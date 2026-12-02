import React from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'outline-inverse' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  /** Renders the button as a router link (one focusable element instead of a button inside a link). */
  to?: string;
  /** Router state passed with `to` (e.g. where to return after signing in). */
  linkState?: unknown;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  to,
  linkState,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-semibold transition-all duration-150 rounded-lg cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-secondary focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const sizeClasses = {
    // 44px minimum touch target on phones; compact sizes from the sm breakpoint up.
    sm: 'text-xs px-3 py-1.5 gap-1.5 min-h-11 sm:min-h-8',
    md: 'text-sm px-4 py-2 gap-2 min-h-11 sm:min-h-10',
    lg: 'text-sm sm:text-base px-5 py-2.5 gap-2.5 min-h-11 sm:min-h-12',
  };

  const variantClasses = {
    primary:
      'bg-brand-primary text-white hover:bg-brand-hover active:bg-brand-deep shadow-xs border border-transparent',
    secondary:
      'bg-brand-deep text-white hover:bg-brand-night active:bg-brand-midnight shadow-xs border border-transparent',
    outline:
      'bg-white text-brand-ink border border-brand-border hover:bg-brand-surface hover:border-brand-secondary active:bg-brand-lavender',
    'outline-inverse':
      'bg-white/10 text-white border border-white/25 hover:bg-white/20 active:bg-white/25 focus-visible:ring-white/40',
    ghost:
      'bg-transparent text-brand-muted hover:bg-brand-lavender hover:text-brand-deep active:bg-brand-mist',
    danger:
      'bg-red-600 text-white hover:bg-red-700 active:bg-red-800 shadow-xs border border-transparent focus-visible:ring-red-500',
  };

  const classes = `${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`;
  const content = (
    <>
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span className="truncate">{children}</span>
      {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </>
  );

  if (to) {
    const { onClick, title, id } = props;
    return (
      <Link
        to={to}
        state={linkState}
        id={id}
        title={title}
        onClick={onClick as unknown as React.MouseEventHandler<HTMLAnchorElement>}
        aria-label={props['aria-label']}
        className={`${classes} no-underline`}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      className={classes}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0">{leftIcon}</span>
      )}
      <span className="truncate">{children}</span>
      {!isLoading && rightIcon && <span className="shrink-0">{rightIcon}</span>}
    </button>
  );
};
