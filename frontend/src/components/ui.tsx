import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';
import { percent } from '../lib/stats';
import { deleteRecord, saveRecord } from '../db/repository';
import type { AgendaRecord } from '../db/types';
import { Icon, type IconName } from './Icon';
import { showToast } from './toast';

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

/**
 * Exclui na hora e oferece "Desfazer" no aviso, em vez de pedir confirmação antes:
 * menos atrito e nenhum risco de perder algo por engano.
 */
export function DeleteButton({ record, label }: { record: AgendaRecord; label: string }) {
  return (
    <button
      type="button"
      className="icon-button delete-button"
      aria-label={`Excluir ${label}`}
      title="Excluir"
      onClick={() => {
        void deleteRecord(record.id);
        showToast('Excluído.', { label: 'Desfazer', run: () => void saveRecord(record) });
      }}
    >
      <Icon name="trash" size={18} />
    </button>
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

/** Escolha única em chips: troca um <select> quando as opções cabem na tela. */
export function Chips<T extends string | number>({
  label,
  options,
  value,
  onChange
}: {
  label: string;
  options: readonly (readonly [T, ReactNode])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map(([option, text]) => (
        <button
          key={String(option)}
          type="button"
          role="radio"
          aria-checked={option === value}
          className="chip"
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

const WEEK_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const WEEK_NAMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/** Faixa com os sete dias (0 = domingo); destaca hoje e o dia escolhido. */
export function WeekStrip({
  value,
  onChange,
  marks
}: {
  value: number;
  onChange: (day: number) => void;
  /** Dias com alguma marca (ex.: atividades feitas), mostrados com um ponto. */
  marks?: ReadonlySet<number>;
}) {
  const todayIndex = new Date().getDay();
  return (
    <div className="week-strip" role="radiogroup" aria-label="Dia da semana">
      {WEEK_LETTERS.map((letter, day) => (
        <button
          key={WEEK_NAMES[day]}
          type="button"
          role="radio"
          aria-checked={day === value}
          aria-label={`${WEEK_NAMES[day] ?? ''}${day === todayIndex ? ' (hoje)' : ''}`}
          className={`week-day${day === todayIndex ? ' is-today' : ''}`}
          onClick={() => onChange(day)}
        >
          {letter}
          {marks?.has(day) && <span className="week-dot" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

/** Formulário ou conteúdo secundário recolhido: abre com um toque. */
export function Collapsible({
  summary,
  icon = 'plus',
  defaultOpen = false,
  children
}: {
  summary: string;
  icon?: IconName;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="collapsible" open={defaultOpen}>
      <summary>
        <Icon name={icon} size={18} />
        {summary}
      </summary>
      <div className="collapsible-body">{children}</div>
    </details>
  );
}
