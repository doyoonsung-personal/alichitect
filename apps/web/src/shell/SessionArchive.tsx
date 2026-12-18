import { useId, useRef, useState } from 'react';
import { useController, useStore, useT } from '../store/react.tsx';
import type { SessionRecord } from '../store/types.ts';

export function useSessionArchive() {
  const { t } = useT();
  const controller = useController();
  const store = useStore();
  const dialog = useRef<HTMLDialogElement>(null);
  const originSession = useRef<string | null>(null);
  const fileVersion = useRef(0);
  const titleId = useId();
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [selected, setSelected] = useState('');
  const [invalid, setInvalid] = useState(false);

  async function read(file: File | undefined): Promise<void> {
    const mine = ++fileVersion.current;
    setSessions([]);
    setSelected('');
    setInvalid(false);
    if (!file) return;
    try {
      const archive = await import('../store/archive.ts');
      const records = file.size <= archive.MAX_ARCHIVE_BYTES ? archive.readSessionArchive(await file.text()) : [];
      if (mine !== fileVersion.current) return;
      setSessions(records);
      setInvalid(!records.length);
      if (records.length === 1) setSelected(records[0].id);
    } catch {
      if (mine === fileVersion.current) setInvalid(true);
    }
  }

  function open(): void {
    setSessions([]);
    setSelected('');
    setInvalid(false);
    originSession.current = store.getState().session.id;
    dialog.current?.querySelector('form')?.reset();
    dialog.current?.showModal();
  }

  function importSelection(): void {
    const chosen = sessions.find(session => session.id === selected);
    const state = store.getState();
    if (!chosen || !state.persistenceEnabled || state.session.id !== originSession.current || state.work) return;
    dialog.current?.close();
    void controller.importSession({ ...chosen, id: crypto.randomUUID() });
  }

  return { open, dialog: <dialog className="session-archive" ref={dialog} aria-labelledby={titleId}
    onClose={() => { fileVersion.current++; setSessions([]); }}>
    <form method="dialog" onSubmit={e => { e.preventDefault(); importSelection(); }}>
      <h2 id={titleId}>{t('sessionStorage.import')}</h2>
      <input type="file" accept=".json,application/json" aria-labelledby={titleId} onChange={e => void read(e.currentTarget.files?.[0])} />
      {invalid && <p role="alert">{t('sessionStorage.invalidArchive')}</p>}
      {!!sessions.length && <label>{t('sessionStorage.archiveSession')}
        <select value={selected} onChange={e => setSelected(e.target.value)}>
          <option value="" disabled>{t('sessionStorage.archiveSession')}</option>
          {sessions.map(session => <option key={session.id} value={session.id}>{session.title || t('header.untitled')}</option>)}
        </select>
      </label>}
      <div className="session-archive__actions">
        <button className="btn btn--secondary" type="button" onClick={() => dialog.current?.close()}>{t('workflow.pop.close')}</button>
        <button className="btn btn--primary" type="submit" disabled={!selected}>{t('sessionStorage.import')}</button>
      </div>
    </form>
  </dialog> };
}
