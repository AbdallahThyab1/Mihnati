import { localState } from '../messages';
import { Catalog } from '../providers/Catalog';
import Portfolio from '../providers/Portfolio';
import { supabase as db } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { read, rpc, useRows } from '../data';
import { Button, Card, Label, Page, useAction, useUI } from '../ui';
import { Guard, Status } from '../State';
export default function Moderation() {
  const { user } = useAuth(), { t } = useUI();
  const data = useRows<boolean>(
    user?.id ?? '',
    async () => [await read(db.rpc('is_staff'))],
    !!user,
  );
  return (
    <Guard>
      <Page title={t('الإدارة', 'Moderation')}>
        <Status data={data} />
        {data.rows[0]
          ? <Queue />
          : !data.loading && <Label>{t('للمشرفين فقط', 'Staff only')}</Label>}
      </Page>
    </Guard>
  );
}
type Entry = {
  id: string;
  name?: string;
  user_id?: string;
  description?: string;
  specialty?: string;
  comment?: string;
  body?: string;
  kind?: string;
  subject?: string;
  action?: string;
};
function Queue() {
  const { t } = useUI(), { run, notice, busy } = useAction();
  const data = useRows<{ entries: Entry[]; actions: string[]; title: string }>(
    'queue',
    async () =>
      Promise.all([
        {
          title: 'Listings',
          actions: ['published', 'rejected'],
          query: db.from('craftsmen').select('id,name,specialty,description').eq(
            'publication',
            'submitted',
          ),
        },
        {
          title: 'Reviews',
          actions: ['approved', 'hidden'],
          query: db.from('reviews').select('id,comment').eq('moderation', 'pending'),
        },
        {
          title: 'Issues',
          actions: ['resolve'],
          query: db.from('issues').select('id,body,kind').eq('resolved', false),
        },
        {
          title: 'Published',
          actions: ['suspended'],
          query: db.from('craftsmen').select('id,name,user_id').eq('publication', 'published'),
        },
        {
          title: 'Suspended',
          actions: [],
          query: db.from('craftsmen').select('id,name,user_id').eq('publication', 'suspended'),
        },
        {
          title: 'Audit',
          actions: [],
          query: db.from('decisions').select('id,subject,action').order('created_at', {
            ascending: false,
          }),
        },
      ].map(async ({ title, actions, query }) => ({
        title,
        actions,
        entries: await read<Entry[]>(query.limit(50)),
      }))),
  );
  return (
    <>
      <Status data={data} />
      {notice}
      <Portfolio staff />
      {data.rows.map((q) => (
        <Card key={localState(q.title, t)}>
          <Label bold>{localState(q.title, t)} · {q.entries.length}</Label>
          {q.entries.map((row) => (
            <Card key={row.id}>
              {q.title === 'Listings' && <Catalog id={row.id} />}
              <Label bold>{row.name || row.kind || row.subject || localState(q.title, t)}</Label>
              {[row.specialty, row.description, row.comment, row.body, row.action].filter(Boolean)
                .map((detail, i) => <Label key={i}>{detail}</Label>)}
              <Label muted size={12}>{t('المرجع', 'Reference')} · {row.id}</Label>
              {row.user_id && (
                <Button
                  title={q.title === 'Suspended'
                    ? t('استعادة الحساب', 'Restore account')
                    : t('تعليق الحساب', 'Suspend account')}
                  on={() =>
                    run(async () => {
                      await rpc('set_suspension', {
                        target: row.user_id!,
                        blocked: q.title !== 'Suspended',
                      });
                      data.reload();
                    })}
                />
              )}
              {q.actions.map((decision) => (
                <Button
                  disabled={busy}
                  key={decision}
                  title={localState(decision, t)}
                  on={() =>
                    run(async () => {
                      await rpc('moderate', { target: row.id, decision });
                      data.reload();
                    }, t('تم الحفظ', 'Recorded'))}
                />
              ))}
            </Card>
          ))}
        </Card>
      ))}
    </>
  );
}
