import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

/**
 * A dialog built on the native <dialog> element, which brings focus trapping,
 * Escape to close and inert background content without hand-rolling any of it.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'md' | 'lg';
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-label={title}
      // Escape fires cancel; both paths report the close upwards.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
      // A click that lands on the dialog element itself is a backdrop click,
      // because the panel below stops its own clicks from reaching here.
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="bg-ink/40 fixed inset-0 z-50 m-0 h-full max-h-full w-full max-w-full
        items-end justify-center p-0 backdrop-blur-sm open:flex sm:items-center sm:p-4"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className={`bg-surface max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl p-5 shadow-xl
          sm:rounded-2xl sm:p-6 ${size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
      >
        <h2 className="text-ink text-lg font-bold">{title}</h2>
        {description && <p className="text-ink-soft mt-1 text-sm">{description}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </dialog>
  );
}
