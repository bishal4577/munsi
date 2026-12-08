import './Button.css';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`munsi-btn munsi-btn--${variant} munsi-btn--${size} ${className}`.trim()}
      {...props}
    >
      {loading ? 'Please wait...' : children}
    </button>
  );
}
