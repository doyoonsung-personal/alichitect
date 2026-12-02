import type { LeadSessionResponse } from '@ali/core/booth.ts';
import { t, type Lang } from '../i18n/t.ts';
import { reviveSession } from '../store/sessions.ts';
import type { SessionRecord } from '../store/types.ts';

export async function importBoothLead(id: string, fresh: SessionRecord, lang: Lang, request = fetch): Promise<SessionRecord> {
  if (!/^l_[a-f0-9]{16}$/.test(id)) throw new Error('Invalid lead ID');
  const response = await request('/admin/api/booth-leads/' + id + '/session', { cache: 'no-store' });
  if (!response.ok) throw new Error('Lead unavailable');
  const data = await response.json() as LeadSessionResponse;
  if (data.id !== id || !data.contact || typeof data.contact.email !== 'string') throw new Error('Invalid lead response');
  const record = reviveSession(data.session);
  if (!record) throw new Error('Invalid lead snapshot');
  const name = data.contact.company || data.contact.name || data.contact.email;
  if (typeof name !== 'string') throw new Error('Invalid lead contact');
  return { ...record, id: fresh.id, createdAt: fresh.createdAt, title: name + ' · ' + t(lang, 'booth.leadCopy'), titleVersion: 1 };
}
