import type { ReactNode } from 'react';
import { Logo, Wordmark } from './Logo';

/**
 * The frame shared by sign in and sign up: a brand panel on wide screens,
 * and just the form on a phone.
 */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="bg-ink relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:flex">
        <span className="inline-flex items-center gap-2">
          <Logo className="text-accent size-7" />
          <span className="text-[1.0625rem] font-extrabold tracking-tight">Ticketline</span>
        </span>

        <div className="relative z-10 max-w-sm">
          <h2 className="text-[2.5rem] leading-[1.1] font-extrabold tracking-tight">
            Every seat
            <br />
            accounted for.
          </h2>
          <p className="mt-4 text-[0.9375rem] leading-relaxed text-white/60">
            Concerts, conferences, sport and theatre. Seats are reserved the moment you book, so a
            ticket is never sold twice.
          </p>
        </div>

        {/* Decorative only, and kept out of the accessibility tree. */}
        <div
          aria-hidden="true"
          className="bg-accent/25 absolute -right-24 -bottom-24 size-80 rounded-full blur-3xl"
        />
        <p className="relative z-10 text-xs text-white/35">
          Built for the Incubyte TDD kata
        </p>
      </aside>

      <main className="flex items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="lg:hidden">
            <Wordmark />
          </div>
          <h1 className="text-ink mt-8 text-2xl font-extrabold tracking-tight lg:mt-0">{title}</h1>
          <p className="text-ink-soft mt-1.5 text-sm">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <div className="text-ink-soft mt-6 text-sm">{footer}</div>
        </div>
      </main>
    </div>
  );
}
