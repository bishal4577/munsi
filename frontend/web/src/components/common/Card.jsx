import './Card.css';

export function Card({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`munsi-card ${className}`.trim()}>
      {(title || action) && (
        <header className="munsi-card__header">
          <div>
            {title && <h2 className="munsi-card__title">{title}</h2>}
            {subtitle && <p className="munsi-card__subtitle">{subtitle}</p>}
          </div>
          {action && <div className="munsi-card__action">{action}</div>}
        </header>
      )}
      <div className="munsi-card__body">{children}</div>
    </section>
  );
}
