import { dismiss, useToast } from "../lib/toast.js";

export default function Toaster() {
  const current = useToast();
  return (
    <div className="toaster" role="status" aria-live="polite">
      {current && (
        <button key={current.id} type="button" className={`toast toast-${current.tone}`} onClick={() => dismiss(current.id)}>
          {current.icon && <span className="toast-icon" aria-hidden="true">{current.icon}</span>}
          <span>
            <strong>{current.title}</strong>
            {current.text && <small>{current.text}</small>}
          </span>
        </button>
      )}
    </div>
  );
}
