import { dismissToast, useToastStore } from '../../store/toastStore.js';
import Icon from './Icon.jsx';

export default function ToastRegion() {
  const toasts = useToastStore((state) => state.toasts);

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className="toast">
          <p className="toast__text">
            <Icon name="check" size={18} />
            <span>{toast.message}</span>
          </p>
          {toast.action && (
            <button
              type="button"
              className="toast__action"
              onClick={() => {
                dismissToast(toast.id);
                toast.action.onSelect();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
