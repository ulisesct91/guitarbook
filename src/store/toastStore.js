import { create } from 'zustand';

const DEFAULT_DURATION_MS = 5000;
const timers = new Map();
let nextId = 1;

/** Short confirmations ("Moved to the trash · Undo"); one at a time keeps them readable. */
export const useToastStore = create(() => ({ toasts: [] }));

export function dismissToast(id) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  useToastStore.setState((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
}

/** `action`: { label, onSelect } for an optional button such as "Deshacer". */
export function showToast(message, { action = null, durationMs = DEFAULT_DURATION_MS } = {}) {
  for (const toast of useToastStore.getState().toasts) dismissToast(toast.id);
  const id = nextId++;
  useToastStore.setState({ toasts: [{ id, message, action }] });
  timers.set(
    id,
    setTimeout(() => dismissToast(id), durationMs),
  );
  return id;
}
