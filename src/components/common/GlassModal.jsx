import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import "../../styles/Money.css";

// Popup drawn on top of the whole app (outside the page layout).
export default function GlassModal({ title, onClose, onSubmit, children, error, small = false, submitLabel = "Save" }) {
  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="taskbar-modal-overlay money-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <form className={`money-modal ${small ? "money-modal-small" : ""}`} onSubmit={onSubmit}>
        <div className="money-modal-head">
          <h2 className="taskbar-modal-title">{title}</h2>
          <button type="button" className="taskbar-modal-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
        {error && <p className="money-error" role="alert">{error}</p>}
        <div className="money-modal-actions">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary-button">{submitLabel}</button>
        </div>
      </form>
    </div>,
    document.body
  );
}
