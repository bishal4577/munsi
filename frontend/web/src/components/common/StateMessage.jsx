import { Loader2, AlertTriangle, Inbox } from 'lucide-react';
import { Button } from './Button';
import './StateMessage.css';

export function StateMessage({ type = 'empty', title, message, onRetry }) {
  const Icon = type === 'loading' ? Loader2 : type === 'error' ? AlertTriangle : Inbox;

  return (
    <div className="state-message" role={type === 'error' ? 'alert' : 'status'}>
      <Icon
        size={28}
        className={`state-message__icon ${type === 'loading' ? 'state-message__spin' : ''}`}
      />
      {title && <h3 className="state-message__title">{title}</h3>}
      {message && <p className="state-message__text">{message}</p>}
      {type === 'error' && onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  );
}
