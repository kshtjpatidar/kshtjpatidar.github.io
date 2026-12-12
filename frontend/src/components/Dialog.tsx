import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from './Button';

interface DialogProps {
  title: string;
  children: ReactNode;
  onClose: () => void;
}

/** Renders a modal dialog with focus containment, Escape handling, and focus restoration. */
export function Dialog({ title, children, onClose }: DialogProps) {
  const dialogElement = useRef<HTMLElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const autofocus = dialogElement.current?.querySelector<HTMLElement>('[data-autofocus]');
    const firstFocusable = dialogElement.current?.querySelector<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    (autofocus ?? firstFocusable ?? dialogElement.current)?.focus();

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab' || !dialogElement.current) return;

      const focusableElements = Array.from(dialogElement.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ));
      if (focusableElements.length === 0) {
        event.preventDefault();
        dialogElement.current.focus();
        return;
      }

      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;
      if (event.shiftKey && (activeElement === first || activeElement === dialogElement.current || !dialogElement.current.contains(activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (activeElement === last || !dialogElement.current.contains(activeElement))) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink/80 p-4 backdrop-blur-sm">
      <section
        ref={dialogElement}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="w-full max-w-lg rounded-3xl border border-line bg-surface p-6 shadow-2xl outline-none sm:p-8"
      >
        <header className="mb-6 flex items-start justify-between gap-5">
          <h2 id={titleId} className="font-display text-2xl font-medium text-paper">{title}</h2>
          <Button
            variant="secondary"
            aria-label="Close dialog"
            onClick={onClose}
            className="size-11 shrink-0 px-0 py-0 text-lg"
          >
            ×
          </Button>
        </header>
        {children}
      </section>
    </div>
  );
}
