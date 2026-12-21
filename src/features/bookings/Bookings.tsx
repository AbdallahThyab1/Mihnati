import { CalendarDays, Clock3 } from 'lucide-react-native';
import { bookingDays, validDate } from './dates';
import { localState } from '../messages';
import { useCatalog } from '../providers/Catalog';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { supabase as db } from '../../lib/supabase';
import { Button, Card, Field, Label, Page, useAction, useUI } from '../ui';
import { read, rpc, useRows } from '../data';
import { Guard, Status } from '../State';
import { useProvider } from '../providers/Profile';
type Booking = {
  id: string;
  customer_id: string;
  craftsman_id: string;
  service_title: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  booking_date: string;
  booking_time: string;
  notes: string;
  customer_address: string;
  customer_phone: string;
  customer_name: string;
  starts_at: string;
  craftsmen: { name: string } | null;
};
export function Request() {
  const { craftsmanId, existing } = useLocalSearchParams<
    { craftsmanId: string; existing?: string }
  >();
  const { profile } = useAuth(), { t, ar, c } = useUI(), { run, busy, notice } = useAction();
  const data = useProvider(craftsmanId), p = data.rows[0];
  const [day, D] = useState(''),
    [hour, H] = useState(''),
    [details, N] = useState(''),
    [address, A] = useState('');
  const catalog = useCatalog(craftsmanId), [service, chooseService] = useState('');
  const [today] = useState(() => new Date());
  const days = bookingDays(today, ar);
  const validDay = validDate(day);
  const hours = useRows<{ slot: string }>(
    craftsmanId + day,
    () => read(db.rpc('available_hours', { target: craftsmanId, day })),
    !!profile && validDay,
  );
  return (
    <Guard>
      <Page title={t('طلب حجز', 'Booking request')}>
        <Status data={data} />
        {p && (
          <Card>
            <Label bold size={19}>{p.name} · {p.specialty}</Label>
            {!existing && catalog.rows.length > 0 && (
              <>
                <Button title={p.specialty} primary={!service} on={() => chooseService('')} />
                {catalog.rows.map((v) => (
                  <Button
                    key={v.id}
                    title={[v.title, v.price_range].filter(Boolean).join(' · ')}
                    primary={service === v.id}
                    on={() => chooseService(v.id)}
                  />
                ))}
              </>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <CalendarDays color={c.accent} size={20} />
              <Label bold>{t('اختر اليوم', 'Choose a day')}</Label>
            </View>
            <Label muted>{p.working_hours} · {t('بتوقيت فلسطين', 'Palestine time')}</Label>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {days.map((d) => (
                <Button
                  key={d.id}
                  primary={day === d.id}
                  title={d.title}
                  on={() => {
                    D(d.id);
                    H('');
                  }}
                />
              ))}
            </ScrollView>
            <Field
              value={day}
              onChangeText={(v) => {
                D(v);
                H('');
              }}
              maxLength={10}
              placeholder={t('التاريخ YYYY-MM-DD', 'Date YYYY-MM-DD')}
            />
            {validDay && (hours.loading || hours.error
              ? <Status data={hours} />
              : !hours.rows.length
              ? <Label muted>{t('لا مواعيد متاحة لهذا اليوم', 'No times available that day')}</Label>
              : null)}
            {day.length === 10 && !validDay && (
              <Label>{t('تحقق من التاريخ', 'Check the date')}</Label>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {hours.rows.length > 0 && (
                <View style={{ width: '100%', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Clock3 color={c.accent} size={20} />
                  <Label bold>{t('الأوقات المتاحة', 'Available times')}</Label>
                </View>
              )}
              {hours.rows.map(({ slot: s }) => (
                <Button
                  key={s}
                  title={s}
                  primary={hour === s}
                  on={() => H(s)}
                />
              ))}
            </View>
            {!existing && (
              <>
                <Field
                  maxLength={500}
                  multiline
                  value={details}
                  onChangeText={N}
                  placeholder={t('ملاحظات اختيارية', 'Optional notes')}
                />
                <Field
                  maxLength={200}
                  value={address}
                  onChangeText={A}
                  placeholder={t(
                    'عنوان اختياري لمشاركته مع المهني',
                    'Optional address shared with provider',
                  )}
                />
              </>
            )}
            <Label muted>
              {t(
                'سيطّلع المهني على اسمك ورقمك. الحجز بانتظار موافقته.',
                'Your name and phone will be shared. The provider must confirm.',
              )}
            </Label>
            {profile?.phone
              ? (
                <Button
                  primary
                  disabled={busy || !validDay || !hours.rows.some((row) => row.slot === hour)}
                  title={existing
                    ? t('طلب تغيير الموعد', 'Request reschedule')
                    : t('تأكيد الطلب', 'Submit request')}
                  on={() =>
                    run(async () => {
                      const id = await rpc(service ? 'request_service' : 'schedule', {
                        target: p.id,
                        day,
                        hour,
                        details,
                        address,
                        ...(service ? { service } : { existing: existing ?? null }),
                      });
                      router.replace({ pathname: '/bookings/[id]', params: { id: String(id) } });
                    })}
                />
              )
              : (
                <Button
                  title={t('أضف رقمك في الحساب', 'Add phone to account')}
                  on={() => router.push('/account')}
                />
              )}
            {notice}
          </Card>
        )}
      </Page>
    </Guard>
  );
}
export default function Bookings() {
  const { id } = useLocalSearchParams<{ id?: string }>(),
    { user } = useAuth(),
    { t } = useUI(),
    { run, busy, notice } = useAction();
  const [now] = useState(Date.now);
  const [version, V] = useState(0), [body, B] = useState(''), [stars, S] = useState(0);
  useFocusEffect(useCallback(() => V((n) => n + 1), []));
  const data = useRows<Booking>([id, user?.id, version].join(), () => {
    let q = db.from('bookings').select('*,craftsmen(name)').order('created_at', {
      ascending: false,
    }).limit(100);
    if (id) q = q.eq('id', id);
    return read(q);
  }, !!user);
  const status = {
    pending: t('قيد الانتظار', 'Pending'),
    confirmed: t('مؤكد', 'Confirmed'),
    completed: t('مكتمل', 'Completed'),
    cancelled: t('ملغى', 'Cancelled'),
  };
  return (
    <Guard>
      <Page title={t('الحجوزات', 'Bookings')}>
        <Status data={data} />
        {data.rows.map((b) => {
          const mine = b.customer_id === user?.id,
            live = b.status === 'pending' || b.status === 'confirmed';
          const decision = (decision: string) =>
            run(async () => {
              await rpc('decide_booking', { target: b.id, decision });
              data.reload();
            });
          return (
            <Card key={b.id}>
              <Label bold>{mine ? b.craftsmen?.name : b.customer_name} · {b.service_title}</Label>
              <Label>{b.booking_date} · {b.booking_time} · {status[b.status]}</Label>
              {!id
                ? (
                  <Button
                    title={t('التفاصيل', 'Details')}
                    on={() => router.push({ pathname: '/bookings/[id]', params: { id: b.id } })}
                  />
                )
                : (
                  <>
                    <Label>{b.notes}</Label>
                    <Label>{b.customer_address}</Label>
                    <Label>‎{b.customer_phone}</Label>
                    {live && (
                      <>
                        {mine
                          ? (
                            <Button
                              title={t('تغيير الموعد', 'Reschedule')}
                              on={() =>
                                router.push({
                                  pathname: '/booking/[craftsmanId]',
                                  params: { craftsmanId: b.craftsman_id, existing: b.id },
                                })}
                            />
                          )
                          : b.status === 'pending'
                          ? (
                            <Button
                              primary
                              title={t('قبول', 'Accept')}
                              on={() => decision('confirmed')}
                            />
                          )
                          : Date.parse(b.starts_at) <= now && (
                            <Button
                              primary
                              title={t('إتمام الخدمة', 'Complete service')}
                              on={() => decision('completed')}
                            />
                          )}
                        <Button
                          disabled={busy}
                          title={mine
                            ? t('إلغاء الحجز', 'Cancel booking')
                            : t('رفض / إلغاء', 'Decline / cancel')}
                          on={() => decision('cancelled')}
                        />
                      </>
                    )}
                    {mine && b.status === 'completed' && (
                      <>
                        <View style={{ flexDirection: 'row', gap: 4 }}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Button
                              key={n}
                              title={String(n)}
                              primary={n === stars}
                              on={() => S(n)}
                            />
                          ))}
                        </View>
                        <Field
                          value={body}
                          onChangeText={B}
                          maxLength={800}
                          placeholder={t('كيف كانت الخدمة؟', 'How was the service?')}
                        />
                        <Button
                          primary
                          disabled={!stars || !body.trim() || busy}
                          title={t('إرسال التقييم للمراجعة', 'Submit for moderation')}
                          on={() =>
                            run(async () => {
                              await rpc('rate', { target: id, stars, body });
                              router.replace('/reviews');
                            })}
                        />
                      </>
                    )}
                    {notice}
                  </>
                )}
            </Card>
          );
        })}
      </Page>
    </Guard>
  );
}
export function Reviews() {
  const { id } = useLocalSearchParams<{ id?: string }>(), { user } = useAuth(), { t } = useUI();
  const data = useRows<
    {
      id: string;
      rating: number;
      comment: string;
      author_name: string;
      service: string;
      moderation: string;
    }
  >(id ?? user?.id ?? '', () => {
    const q = db.from('reviews').select('id,rating,comment,author_name,service,moderation').order(
      'created_at',
      { ascending: false },
    ).limit(100);
    return read(
      id ? q.eq('craftsman_id', id).eq('moderation', 'approved') : q.eq('customer_id', user!.id),
    );
  }, !!(user || id));
  const content = (
    <Page title={t('التقييمات', 'Reviews')}>
      <Status data={data} />
      {data.rows.map((r) => (
        <Card key={r.id}>
          <Label bold>{r.author_name} · ★ {r.rating}</Label>
          <Label>{r.service}</Label>
          <Label>{r.comment}</Label>
          {!id && <Label muted>{localState(r.moderation, t)}</Label>}
          <Button
            title={t('إبلاغ', 'Report')}
            on={() => router.push({ pathname: '/support', params: { kind: 'report', id: r.id } })}
          />
        </Card>
      ))}
    </Page>
  );
  return id ? content : <Guard>{content}</Guard>;
}
