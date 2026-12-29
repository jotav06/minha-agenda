import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';
import { percent } from '../lib/stats';
import { Icon, type IconName } from './Icon';

export function Card({
  title,
  action,
  children,
  className = ''
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const headingId = useId();
  return (
    <section className={`card ${className}`} aria-labelledby={title ? headingId : undefined}>
      {(title ?? action) && (
        <header className="card-header">
          {title && <h3 id={headingId}>{title}</h3>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type={type} className={`btn btn-${variant} ${className}`} {...props} />;
}

export function Field({
  label,
  hint,
  children
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}

export function ProgressBar({
  value,
  goal,
  label
}: {
  value: number;
  goal: number;
  label: string;
}) {
  const pct = percent(value, goal);
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <div className="progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({ children, icon = 'inbox' }: { children: ReactNode; icon?: IconName }) {
  return (
    <div className="empty">
      <Icon name={icon} size={28} />
      <p>{children}</p>
    </div>
  );
}

export function Status({ children }: { children: ReactNode }) {
  return (
    <p className="status" role="status">
      {children}
    </p>
  );
}

export function DeleteButton({
  onConfirm,
  label = 'Excluir'
}: {
  onConfirm: () => void;
  label?: string;
}) {
  return (
    <Button
      variant="danger"
      className="btn-small"
      onClick={() => {
        if (confirm('Excluir este item?')) onConfirm();
      }}
    >
      {label}
    </Button>
  );
}

export function PageHeader({ title, intro }: { title: string; intro?: string }) {
  return (
    <div className="page-header">
      <h2>{title}</h2>
      {intro && <p>{intro}</p>}
    </div>
  );
}
