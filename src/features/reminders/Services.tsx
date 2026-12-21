import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { supabase as db } from '../../lib/supabase';
import { categories } from '../discovery/domain';
import { Button, Card, Field, Label, Page, useAction, useUI } from '../ui';
import { read, useRows } from '../data';
import { Guard, Status } from '../State';
import { View } from 'react-native';
type Service = {
  id: string;
  title: string;
  last_service_date: string;
  cost: number | null;
  notes: string;
  service_reminders: { id: string; title: string; reminder_date: string; is_completed: boolean }[];
};
export default function Services() {
  const { id } = useLocalSearchParams<{ id?: string }>(),
    { user } = useAuth(),
    { t, ar } = useUI(),
    { run, busy, notice } = useAction();
  const [title, T] = useState(''),
    [date, D] = useState(''),
    [cost, C] = useState(''),
    [category, K] = useState(''),
    [notes, N] = useState('');
  const data = useRows<Service>([id, user?.id].join(), () => {
    const q = db.from('my_services').select(
      'id,title,last_service_date,cost,notes,service_reminders(id,title,reminder_date,is_completed)',
    ).order('last_service_date', { ascending: false }).limit(100);
    return read(id ? q.eq('id', id) : q);
  }, !!user);
  return (
    <Guard>
      <Page title={t('خدماتي', 'My services')}>
        <Status data={data} />
        {data.rows.map((s) => (
          <Card key={s.id}>
            <Label bold>{s.title}</Label>
            <Label>
              {s.last_service_date} · {s.cost == null
                ? ''
                : new Intl.NumberFormat(ar ? 'ar-PS' : 'en', { style: 'currency', currency: 'ILS' })
                  .format(s.cost)}
            </Label>
            {!id
              ? (
                <Button
                  title={t('التفاصيل والتذكيرات', 'Details and reminders')}
                  on={() => router.push({ pathname: '/services/[id]', params: { id: s.id } })}
                />
              )
              : (
                <>
                  <Label>{s.notes}</Label>
                  {s.service_reminders.map((r) => (
                    <Card key={r.id}>
                      <Label>{r.title} · {r.reminder_date}</Label>
                      <Button
                        title={r.is_completed
                          ? t('إعادة التفعيل', 'Reactivate')
                          : t('إيقاف التذكير', 'Disable reminder')}
                        on={() =>
                          run(async () => {
                            await read(
                              db.from('service_reminders').update({ is_completed: !r.is_completed })
                                .eq('id', r.id).select('id').single(),
                            );
                            data.reload();
                          })}
                      />
                    </Card>
                  ))}
                </>
              )}
          </Card>
        ))}
        <Card>
          <Label bold>
            {id
              ? t('تذكير في صندوق الإشعارات', 'Inbox reminder')
              : t('توثيق خدمة', 'Record a service')}
          </Label>
          <Field placeholder={t('العنوان', 'Title')} value={title} onChangeText={T} />
          <Field
            placeholder={t('التاريخ YYYY-MM-DD', 'Date YYYY-MM-DD')}
            value={date}
            onChangeText={D}
          />
          {!id && (
            <>
              <Field
                keyboardType='decimal-pad'
                placeholder={t('التكلفة بالشيكل', 'Cost in ILS')}
                value={cost}
                onChangeText={C}
              />
              <Field placeholder={t('ملاحظات', 'Notes')} value={notes} onChangeText={N} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {categories.map((c) => (
                  <Button
                    key={c[0]}
                    primary={category === c[0]}
                    title={c[ar ? 1 : 2]}
                    on={() => K(c[0])}
                  />
                ))}
              </View>
            </>
          )}
          {notice}
          <Button
            primary
            disabled={busy || !title.trim() || (!id && !category) ||
              !/^\d{4}-\d\d-\d\d$/.test(date)}
            title={t('حفظ', 'Save')}
            on={() =>
              run(async () => {
                if (cost && !/^\d{1,8}(\.\d{1,2})?$/.test(cost)) throw Error();
                const base = { title, user_id: user!.id };
                await read(
                  id
                    ? db.from('service_reminders').insert({
                      ...base,
                      service_id: id,
                      reminder_date: date,
                    })
                    : db.from('my_services').insert({
                      ...base,
                      category_id: category,
                      cost: cost || null,
                      notes,
                      last_service_date: date,
                      currency: 'ILS',
                    }),
                );
                T('');
                D('');
                C('');
                N('');
                data.reload();
              })}
          />
        </Card>
      </Page>
    </Guard>
  );
}
