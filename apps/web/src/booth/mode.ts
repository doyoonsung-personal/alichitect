import { BOOTH_META_NAME, BOOTH_META_VALUE } from '@ali/core/booth.ts';
import type { KeyValueStorage } from '../store/sessions.ts';

/** Read before creating the store: a kiosk must never paint the account/history controls. */
export function boothFromMeta(doc: Pick<Document, 'querySelector'>): boolean {
  return doc.querySelector(`meta[name="${BOOTH_META_NAME}"]`)?.getAttribute('content') === BOOTH_META_VALUE;
}

export function tabStorage(): Storage | null {
  try { return sessionStorage; } catch { return null; }
}

/** Remove every app-owned tab key, including interrupted asks and the auth loop guard. */
export function clearBoothStorage(storage: (KeyValueStorage & Pick<Storage, 'key' | 'length' | 'removeItem'>) | null): void {
  if (!storage) return;
  try {
    for (let i = storage.length - 1; i >= 0; i--) {
      const key = storage.key(i);
      if (key?.startsWith('ab.')) storage.removeItem(key);
    }
  } catch { /* A blocked storage must not prevent the in-memory visitor reset. */ }
}
