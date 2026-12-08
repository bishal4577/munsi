import './Badge.css';

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`munsi-badge munsi-badge--${tone}`}>{children}</span>;
}

export function statusTone(status) {
  if (status === 'paid') return 'success';
  if (status === 'overdue') return 'danger';
  if (status === 'partially_paid') return 'warning';
  return 'neutral';
}
