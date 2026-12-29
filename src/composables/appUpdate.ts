/*
 * Verbindet den Service Worker (src-pwa/register-sw.ts) mit der Oberfläche.
 * Das Update kann vor oder nach dem Start der Oberfläche gemeldet werden.
 */
type Apply = () => void;

let pending: Apply | null = null;
let listener: ((apply: Apply) => void) | null = null;

export function announceUpdate(apply: Apply): void {
  pending = apply;
  listener?.(apply);
}

export function onUpdateAvailable(callback: (apply: Apply) => void): void {
  listener = callback;
  if (pending) callback(pending);
}
