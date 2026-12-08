import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import './Modal.css';

/**
 * Accessible Modal built on native HTML `<dialog>` + `showModal()`.
 * Provides built-in Escape handling, focus management, and backdrop click dismiss.
 */
export function Modal({ open, onClose, title, children, maxWidth = '520px' }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleBackdropClick = (e) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="munsi-dialog"
      style={{ maxWidth }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={handleBackdropClick}
    >
      {open && (
        <div className="munsi-dialog__content">
          <header className="munsi-dialog__header">
            <h3>{title}</h3>
            <button
              type="button"
              className="munsi-dialog__close"
              aria-label="Close modal"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </header>
          <div className="munsi-dialog__body">{children}</div>
        </div>
      )}
    </dialog>
  );
}
