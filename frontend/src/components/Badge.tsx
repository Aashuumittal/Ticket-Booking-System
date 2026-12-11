import type { ReactNode } from 'react';

type Tone = 'neutral' | 'accent' | 'positive' | 'caution' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'bg-raised text-ink-soft',
  accent: 'bg-accent-soft text-accent-dark',
  positive: 'bg-positive-soft text-positive',
  caution: 'bg-caution-soft text-caution',
  danger: 'bg-danger-soft text-danger',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
