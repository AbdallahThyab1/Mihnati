import { Bookmark, CalendarDays, Navigation, Share2 } from 'lucide-react-native';
import { categories } from '../discovery/domain';
import { serviceArt } from '../discovery/art';
import { Catalog } from './Catalog';
import Portfolio from './Portfolio';
import { Image, Linking, Platform, Share, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Button, Card, Label, Page, useAction, useUI } from '../ui';
import { Guard, Status } from '../State';
import { supabase as db } from '../../lib/supabase';
import { read, useRows } from '../data';
import { useAuth } from '../../context/AuthContext';
import ListingCard from '../discovery/ListingCard';
import type { Provider } from '../discovery/domain';
export function useProvider(id: string) {
  return useRows<Provider>(
    id,
    () =>
      read(
        db.from('craftsmen').select(
          'id,name,specialty,description,rating,review_count,area,city,photo,phone,price_value,category_ids,latitude,longitude,verified,working_hours,publication,business,radius_km,gallery,slots',
        ).eq('id', id).eq('publication', 'published').limit(1),
      ),
  );
}
export function Saved() {
  const { user } = useAuth(), { t } = useUI(), [v, set] = useState(0);
  useFocusEffect(useCallback(() => set((n) => n + 1), []));
  const data = useRows<{ craftsmen: Provider }>(
    user?.id + ':' + v,
    () =>
      read(
        db.from('saved_craftsmen').select('craftsmen!inner(*)').eq('user_id', user!.id).eq(
          'craftsmen.publication',
          'published',
        ).limit(100),
      ),
    !!user,
  );
  return (
    <Guard>
      <Page back={false} title={t('المحفوظات', 'Saved')}>
        <Status data={data} />
        {data.rows.map(({ craftsmen }) => <ListingCard key={craftsmen.id} row={craftsmen} />)}
      </Page>
    </Guard>
  );
}
export default function Profile() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { t, c, ar } = useUI(),
    { user } = useAuth(),
    { run, notice, busy } = useAction();
  const data = useProvider(id), p = data.rows[0];
  const saved = useRows<{ craftsman_id: string }>(
    id + user?.id,
    () =>
      read(
        db.from('saved_craftsmen').select('craftsman_id').eq('user_id', user!.id).eq(
          'craftsman_id',
          id,
        ),
      ),
    !!user,
  );
  const url = process.env.EXPO_PUBLIC_SITE_URL ||
    (Platform.OS === 'web' ? window.location.origin : '');
  return (
    <Page title={p?.name ?? t('الملف المهني', 'Provider')}>
      <Status data={data} />
      {p && (
        <>
          <Card>
            {!p.gallery?.length && (
              <View>
                <Image
                  accessible={false}
                  source={serviceArt(p.category_ids?.[0])?.[0] ??
                    require('../../../assets/experience/workshop.jpg')}
                  style={{ width: '100%', height: 170, borderRadius: 16 }}
                />
                <View
                  style={{
                    position: 'absolute',
                    bottom: 10,
                    start: 10,
                    backgroundColor: '#090C1CD9',
                    borderRadius: 9,
                    paddingHorizontal: 9,
                    paddingVertical: 3,
                  }}
                >
                  <Label color='white' size={12}>{t('صورة توضيحية', 'Illustrative photo')}</Label>
                </View>
              </View>
            )}
            {(p.gallery ?? []).map((uri, i) =>
              uri?.startsWith('https://') && (
                <Image
                  key={i}
                  source={{ uri }}
                  style={{ width: '100%', height: 210, borderRadius: 14 }}
                />
              )
            )}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {p.photo?.startsWith('https://')
                ? (
                  <Image
                    source={{ uri: p.photo }}
                    style={{ width: 64, height: 64, borderRadius: 21 }}
                  />
                )
                : (
                  <View
                    style={{
                      width: 56,
                      height: 56,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 18,
                      backgroundColor: c.tint,
                    }}
                  >
                    <Label bold size={24} color={c.accent}>{Array.from(p.name)[0]}</Label>
                  </View>
                )}
              <View style={{ flex: 1 }}>
                <Label bold size={20}>{p.specialty}</Label>
                <Label muted size={13}>
                  {categories.filter((v) => p.category_ids?.includes(v[0])).map((v) =>
                    v[ar ? 1 : 2]
                  ).join(' · ')}
                </Label>
              </View>
            </View>
            <Label>
              {[p.city, p.area, p.radius_km ? p.radius_km + t(' كم', ' km') : null].filter(Boolean)
                .join(' · ')}
            </Label>
            {!!p.description && <Label>{p.description}</Label>}
            <Label>{p.working_hours}</Label>
            <Label>{p.price_value || t('السعر عند الاستفسار', 'Contact for pricing')}</Label>
            <Label muted>
              {p.verified ? t('موثّق', 'Verified') : t('لم يتم توثيق الهوية', 'Identity unverified')}
            </Label>
            <Label>
              {p.review_count
                ? '★ ' + p.rating + ' (' + p.review_count + ')'
                : t('لا تقييمات بعد', 'No ratings yet')}
            </Label>
            {p.slots.length > 0 && (
              <Button
                primary
                icon={<CalendarDays size={18} color='white' />}
                title={t('طلب حجز', 'Request booking')}
                on={() =>
                  router.push({ pathname: '/booking/[craftsmanId]', params: { craftsmanId: id } })}
              />
            )}
            {/^\+[1-9]\d{7,14}$/.test(p.phone) && (
              <>
                <Button
                  title={t('اتصال ', 'Call ') + '‎' + p.phone}
                  on={() => run(() => Linking.openURL('tel:' + p.phone))}
                />
                <Button
                  title='WhatsApp'
                  on={() => run(() => Linking.openURL('https://wa.me/' + p.phone.slice(1)))}
                />
              </>
            )}
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Button
                icon={<Navigation size={17} color={c.accent} />}
                title={t('الاتجاهات', 'Directions')}
                on={() =>
                  run(() =>
                    Linking.openURL(
                      'https://www.google.com/maps/dir/?api=1&destination=' + p.latitude + ',' +
                        p.longitude,
                    )
                  )}
              />
              <Button
                disabled={busy || saved.loading || saved.error}
                icon={<Bookmark size={17} color={c.accent} />}
                title={saved.rows.length ? t('إزالة من المحفوظات', 'Unsave') : t('حفظ', 'Save')}
                on={() => {
                  if (!user) return router.push('/account');
                  void run(async () => {
                    const key = { user_id: user.id, craftsman_id: id };
                    await read(
                      saved.rows.length
                        ? db.from('saved_craftsmen').delete().match(key)
                        : db.from('saved_craftsmen').insert(key),
                    );
                    saved.reload();
                  });
                }}
              />
              <Button
                icon={<Share2 size={17} color={c.accent} />}
                title={t('مشاركة', 'Share')}
                on={() =>
                  run(async () => {
                    if (!url) throw Error();
                    const message = url + '/profile/' + encodeURIComponent(id);
                    if (Platform.OS === 'web' && !navigator.share) {
                      await navigator.clipboard.writeText(message);
                      return;
                    }
                    if (Platform.OS === 'web') {
                      await navigator.share({ url: message });
                      return;
                    }
                    await Share.share({ message });
                  })}
              />
            </View>
            {notice}
          </Card>
          <Catalog id={p.id} />
          <Portfolio id={p.id} />
          <Button
            title={t('التقييمات', 'Reviews')}
            on={() => router.push({ pathname: '/reviews/[id]', params: { id } })}
          />
          <Button
            title={t('إبلاغ', 'Report')}
            on={() => router.push({ pathname: '/support', params: { kind: 'report', id } })}
          />
        </>
      )}
    </Page>
  );
}
