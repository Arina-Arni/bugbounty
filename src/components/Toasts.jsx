import { Bell, CircleCheck, CircleX, TriangleAlert, X } from 'lucide-react';

const ICONS = { success: CircleCheck, error: CircleX, warning: TriangleAlert, info: Bell };

export default function Toasts({ toasts, onDismiss }) {
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICONS[t.level] || Bell;
        return (
          <div key={t.id} className={`toast toast-${t.level}`} role="status">
            <Icon size={18} className="toast-icon" />
            <div className="toast-body">
              {t.title && <div className="toast-title">{t.title}</div>}
              {t.message && <div className="toast-msg">{t.message}</div>}
            </div>
            {t.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  t.action.run();
                  onDismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" className="toast-close" onClick={() => onDismiss(t.id)} aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
