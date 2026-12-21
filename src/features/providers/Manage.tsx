import { localState } from '../messages';
import { Catalog } from './Catalog';
import Portfolio from './Portfolio';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Button, Card, Field, Label, Page, useAction, useUI } from '../ui';
import { Guard, Status } from '../State';
import { read, rpc, useRows } from '../data';
import { supabase as db } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import Geo from '../discovery/Geo';
import { categories, focus, initial, type Point, type Provider } from '../discovery/domain';
export function Dashboard() {
  const { user } = useAuth(), { t, c } = useUI(), [v, V] = useState(0);
  useFocusEffect(useCallback(() => V((n) => n + 1), []));
  const stats = useRows<{ listing_id: string; total: number; finished: number; pending: number }>(
    user?.id + ':' + v,
    () => read(db.rpc('listing_stats')),
    !!user,
  );
  const data = useRows<Provider>(
    user?.id + ':' + v,
    () => read(db.from('craftsmen').select('*').eq('user_id', user!.id)),
    !!user,
  );
  return (
    <Guard>
      <Page title={t('لوحة المهني', 'Provider dashboard')}>
        <Button primary title={t('إضافة نشاط', 'Add listing')} on={() => router.push('/join')} />
        <Button
          title={t('إدارة الحجوزات', 'Manage bookings')}
          on={() => router.push('/bookings')}
        />
        <Status data={data} />
        {data.rows.map((p) => (
          <Card key={p.id}>
            <Label bold>{p.name} · {localState(p.publication, t)}</Label>
            {stats.rows.filter((r) => r.listing_id === p.id).map((r) => (
              <View key={r.listing_id} style={{ flexDirection: 'row', gap: 7 }}>
                {([[r.total, t('الحجوزات', 'Bookings')], [r.finished, t('مكتملة', 'Complete')], [
                  r.pending,
                  t('معلّقة', 'Pending'),
                ]] as const).map(([value, label]) => (
                  <View
                    key={label}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      backgroundColor: c.tint,
                      borderRadius: 16,
                      padding: 9,
                    }}
                  >
                    <Label bold color={c.accent} size={22}>{value}</Label>
                    <Label size={12}>{label}</Label>
                  </View>
                ))}
              </View>
            ))}
            <Label>{p.specialty} · {p.review_count} {t('تقييم', 'reviews')}</Label>
            <Button
              title={t('إدارة الخدمة والمواعيد', 'Manage service & schedule')}
              on={() => router.push({ pathname: '/join', params: { id: p.id } })}
            />
            <Portfolio id={p.id} owner />
            {!['draft', 'suspended'].includes(p.publication) && (
              <Catalog id={p.id} edit refresh={data.reload} />
            )}
            <Button
              title={t('التقييمات', 'Reviews')}
              on={() => router.push({ pathname: '/reviews/[id]', params: { id: p.id } })}
            />
          </Card>
        ))}
      </Page>
    </Guard>
  );
}
export default function Join() {
  const { id } = useLocalSearchParams<{ id?: string }>(), { t } = useUI(), { user } = useAuth();
  const data = useRows<Provider>(
    id + ':' + user?.id,
    () => read(db.from('craftsmen').select('*').eq('user_id', user!.id).eq('id', id)),
    !!(id && user),
  );
  return (
    <Guard>
      <Page title={t('بيانات النشاط', 'Listing details')}>
        {id && <Status data={data} />}
        {(!id || data.rows.length > 0) && <Form key={id} p={data.rows[0]} />}
      </Page>
    </Guard>
  );
}
function Form({ p }: { p?: Provider }) {
  const { t, ar } = useUI(), { run, notice, busy } = useAction(), { profile } = useAuth();
  const [item, set] = useState({
    name: p?.name ?? '',
    phone: p?.phone ?? profile?.phone ?? '',
    specialty: p?.specialty ?? '',
    description: p?.description ?? '',
    city: p?.city ?? profile?.city ?? '',
    area: p?.area ?? '',
    working_hours: p?.working_hours ?? '',
    price_value: p?.price_value ?? '',
    radius_km: p?.radius_km?.toString() ?? '',
    category: p?.category_ids[0] ?? '',
    business: p?.business ?? false,
  });
  const [slots, S] = useState(p?.slots ?? []),
    [point, P] = useState<Point | undefined>(p && { latitude: p.latitude, longitude: p.longitude }),
    [fail, F] = useState(false);
  const [camera] = useState(p ? focus(p.latitude, p.longitude) : initial);
  function field(k: Exclude<keyof typeof item, 'business'>, a: string, e: string) {
    return (
      <Field
        value={item[k]}
        placeholder={t(a, e)}
        onChangeText={(v) => set({ ...item, [k]: v })}
      />
    );
  }
  const save = (submit: boolean) =>
    run(async () => {
      if (!point || !item.category || !/^\+[1-9]\d{7,14}$/.test(item.phone)) throw Error();
      await rpc('write_listing', {
        item: { ...item, id: p?.id, radius_km: item.radius_km || null, ...point, slots },
        submit,
      });
      router.replace('/dashboard');
    });
  return (
    <>
      <Card>
        <Button
          title={item.business
            ? t('نوع النشاط · شركة', 'Type · Business')
            : t('نوع النشاط · مستقل', 'Type · Independent')}
          on={() => set({ ...item, business: !item.business })}
        />
        {field('name', 'اسم العرض', 'Public name')}
        {field('phone', 'الهاتف العام +970…', 'Public phone +970…')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {categories.map((v) => (
            <Button
              key={v[0]}
              title={v[ar ? 1 : 2]}
              primary={v[0] === item.category}
              on={() => set({ ...item, category: v[0] })}
            />
          ))}
        </View>
        {field('specialty', 'اسم الخدمة', 'Service name')}
        {field('description', 'التفاصيل', 'Description')}
        {field('price_value', 'نطاق السعر بالشيكل (اختياري)', 'Price range in ILS (optional)')}
      </Card>
      <Card>
        {field('city', 'المدينة أو البلدة', 'City or town')}
        {field('area', 'الحي', 'Area')}
        {field('radius_km', 'نطاق الخدمة بالكيلومترات', 'Service radius in km')}
        <Label>
          {t(
            'حدّد نقطة عامة للخدمة على الخريطة. تجنّب عنوان المنزل.',
            'Tap a public service point. Avoid home addresses.',
          )}
        </Label>
        <View style={{ height: 320 }}>
          <Geo
            camera={camera}
            marker={point}
            move={() => {}}
            failed={() => F(true)}
            groups={[]}
            pick={() => {}}
            pin={(v) => P({ latitude: v.latitude, longitude: v.longitude })}
          />
        </View>
        {fail && <Label>{t('الخريطة غير مكتملة', 'Map incomplete')}</Label>}
        {point && <Label>{point.latitude.toFixed(4)}, {point.longitude.toFixed(4)}</Label>}
      </Card>
      <Card>
        {field('working_hours', 'أوقات العمل', 'Working hours')}
        <Label>{t('ساعات بدء الحجوزات اليومية · مدة ساعة', 'Daily starts · one-hour slots')}</Label>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0') + ':00').map((s) => (
            <Button
              key={s}
              title={s}
              primary={slots.includes(s)}
              on={() =>
                S(
                  slots.includes(s) ? slots.filter((x) => x !== s) : [...slots, s].sort(),
                )}
            />
          ))}
        </View>
      </Card>
      {p && (
        <Label>
          {t(
            'التعديل يخفي النشاط حتى إعادة الموافقة',
            'Editing hides the listing until approved again',
          )}
        </Label>
      )}
      {notice}
      <Button
        disabled={busy}
        primary
        title={t('إرسال للمراجعة', 'Submit for review')}
        on={() => save(true)}
      />
      <Button disabled={busy} title={t('حفظ مسودة', 'Save draft')} on={() => save(false)} />
    </>
  );
}
