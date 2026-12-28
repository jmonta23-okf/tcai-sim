import { useEffect, useRef } from 'react';

/**
 * Accessibilitat bàsica de diàlegs modals (WCAG 2.1 AA):
 * - Tanca amb la tecla Escape.
 * - Mou el focus dins del diàleg en obrir-se.
 * - Retorna el focus a l'element que el va obrir en tancar-se.
 *
 * Retorna la ref que s'ha de posar al contenidor del diàleg (amb `tabIndex={-1}`).
 */
export function useDialogA11y<T extends HTMLElement = HTMLDivElement>(
  isOpen: boolean,
  onClose: () => void
) {
  const onCloseRef = useRef(onClose);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<T | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen]);

  return dialogRef;
}
