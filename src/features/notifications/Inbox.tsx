import { localState } from '../messages';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { supabase as db } from '../../lib/supabase';
import { Button, Card, Label, Page, useAction, useUI } from '../ui';
import { Guard, Status } from '../State';
import { read, useRows } from '../data';

export default function Inbox() {
  const { user, profile, refreshProfile } = useAuth(),
    { t } = useUI(),
    { run, notice } = useAction();
  const [v, V] = useState(0);
  useFocusEffect(useCallback(() => V((n) => n + 1), []));
  const data = useRows<{ id: number; event: string; subject: string; seen: boolean }>(
    user?.id + ':' + v,
    async () => {
      await read(db.rpc('collect_reminders'));
      return read(
        db.from('inbox').select('id,event,subject,seen').order('created_at', { ascending: false })
          .limit(100),
      );
    },
    !!user,
  );
  return (
    <Guard>
      <Page title={t('الإشعارات', 'Inbox')}>
        {profile && (
          <Button
            title={profile.notifications
              ? t('إيقاف الإشعارات', 'Disable notifications')
              : t('تشغيل الإشعارات', 'Enable notifications')}
            on={() =>
              run(async () => {
                await read(
                  db.from('profiles').update({ notifications: !profile.notifications }).eq(
                    'id',
                    profile.id,
                  ).select('id').single(),
                );
                await refreshProfile();
              })}
          />
        )}
        {notice}
        <Status data={data} />
        {data.rows.map((n) => (
          <Card key={n.id}>
            <Label bold={!n.seen}>{localState(n.event, t)}</Label>
            <Button
              title={t('فتح', 'View')}
              on={() =>
                run(async () => {
                  await read(db.from('inbox').update({ seen: true }).eq('id', n.id));
                  data.reload();
                  if (['pending', 'completed', 'confirmed', 'cancelled'].includes(n.event)) {
                    router.push({ pathname: '/bookings/[id]', params: { id: n.subject } });
                  } else router.push(n.event === 'reminder' ? '/services' : '/dashboard');
                })}
            />
          </Card>
        ))}
      </Page>
    </Guard>
  );
}
