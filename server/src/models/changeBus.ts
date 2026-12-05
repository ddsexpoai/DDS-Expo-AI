/** A tiny "something was saved" signal. The Supabase table mirror listens and copies the change within seconds. */
type Listener = () => void;
const listeners = new Set<Listener>();

export function onDataChanged(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notifyDataChanged() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      /* listeners never break a save */
    }
  }
}
