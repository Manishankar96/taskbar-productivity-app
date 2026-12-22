import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export default function CreativeDialog({
  title,
  onClose,
  busy = false,
  children,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const previousElement = document.activeElement;
    const dialog = dialogRef.current;

    dialog.showModal();

    // Prevent the background page from scrolling.
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      dialog.close();

      document.body.style.overflow = originalOverflow;

      // Return keyboard focus to the button that opened the dialog.
      previousElement?.focus?.();
    };
  }, []);

  const handleCancel = (event) => {
    event.preventDefault();

    // Do not close while a save is running.
    if (!busy) {
      onClose();
    }
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className="cs-dialog cs-scope"
      aria-labelledby="cs-dialog-title"
      onCancel={handleCancel}
    >
      <header className="cs-dialog-header">
        <h2 id="cs-dialog-title">
          {title}
        </h2>

        <button
          type="button"
          className="cs-icon"
          onClick={onClose}
          disabled={busy}
          aria-label="Close dialog"
        >
          ×
        </button>
      </header>

      {children}
    </dialog>,
    document.body
  );
}