import type { InputHTMLAttributes, SelectHTMLAttributes, ReactNode } from 'react';
import { useId } from 'react';

const CONTROL = `w-full rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-[0.9375rem]
  text-ink placeholder:text-ink-faint transition-colors
  hover:border-ink-faint focus:border-accent focus:outline-none
  disabled:bg-raised disabled:text-ink-faint`;

interface FieldShellProps {
  label: string;
  hint?: string;
  error?: string;
  children: (id: string, describedBy: string | undefined) => ReactNode;
}

/**
 * Labels a control and wires up its hint and error text with aria-describedby,
 * so a screen reader announces the same context a sighted user sees.
 */
function FieldShell({ label, hint, error, children }: FieldShellProps) {
  const id = useId();
  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-ink block text-sm font-semibold">
        {label}
      </label>
      {children(id, messageId)}
      {error ? (
        <p id={messageId} className="text-danger text-sm">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="text-ink-faint text-sm">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  hint?: string;
  error?: string;
}

export function TextField({ label, hint, error, className = '', ...rest }: TextFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {(id, describedBy) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={`${CONTROL} ${error ? 'border-danger' : ''} ${className}`}
          {...rest}
        />
      )}
    </FieldShell>
  );
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export function SelectField({
  label,
  hint,
  error,
  className = '',
  children,
  ...rest
}: SelectFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {(id, describedBy) => (
        <select
          id={id}
          aria-describedby={describedBy}
          className={`${CONTROL} appearance-none bg-[length:0.7rem] bg-[right_0.85rem_center] bg-no-repeat pr-9 ${className}`}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%235c5c69' stroke-width='1.75' fill='none' stroke-linecap='round'/%3E%3C/svg%3E\")",
          }}
          {...rest}
        >
          {children}
        </select>
      )}
    </FieldShell>
  );
}
