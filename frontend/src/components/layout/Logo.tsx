/** An original ticket-stub mark, drawn inline so there is no image request. */
export function Logo({ className = 'size-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M5 10.5A2.5 2.5 0 0 1 7.5 8h17A2.5 2.5 0 0 1 27 10.5v3a2.5 2.5 0 0 0 0 5v3A2.5 2.5 0 0 1 24.5 24h-17A2.5 2.5 0 0 1 5 21.5v-3a2.5 2.5 0 0 0 0-5v-3Z"
        fill="currentColor"
      />
      <path
        d="M18 11v10"
        stroke="var(--color-surface)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeDasharray="2 2.5"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <Logo className="text-accent size-7" />
      <span className="text-ink text-[1.0625rem] font-extrabold tracking-tight">Ticketline</span>
    </span>
  );
}
