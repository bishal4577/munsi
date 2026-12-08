import './Badge.css';

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`munsi-badge munsi-badge--${tone}`}>{children}</span>;
}
