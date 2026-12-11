import type { ReactNode } from 'react';

/** An inline message tied to a form, announced as soon as it appears. */
export function Alert({ tone = 'danger', children }: { tone?: 'danger' | 'info'; children: ReactNode }) {
  return (
    <div
      role="alert"
      className={`rounded-lg border px-3.5 py-3 text-sm font-medium ${
        tone === 'danger'
          ? 'border-danger/25 bg-danger-soft text-danger'
          : 'border-line bg-raised text-ink-soft'
      }`}
    >
      {children}
    </div>
  );
}
