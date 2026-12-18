import type { ReactElement } from 'react';
import { useAppState, useController, useT } from '../store/react.tsx';

export function StorageWarning(): ReactElement | null {
  const issue = useAppState((s) => s.storageIssue);
  const controller = useController();
  const { t } = useT();
  function backup(): void {
    const record = controller.unsavedBackup();
    if (!record) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify({ v: 1, sessions: [record] })], { type: 'application/json' }));
    const link = document.createElement('a');
    link.download = 'alichitect-session.json';
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return issue ? <div className="session-storage-warning">
    <span role="alert">{t(issue === 'conflict' ? 'sessionStorage.conflict' : 'sessionStorage.unavailable')}</span>
    <button className="btn btn--secondary" type="button" onClick={backup}>{t('sessionStorage.backup')}</button>
  </div> : null;
}
