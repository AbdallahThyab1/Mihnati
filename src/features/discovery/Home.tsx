import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  cancelAnimation,
  FadeInDown,
  ReduceMotion,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  ArrowUpLeft,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  ChevronDown,
  History,
  Map,
  MapPin,
  Search,
} from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { read, useRows } from '../data';
import { Brand, Button, Field, Label, useUI } from '../ui';
import {
  bounds,
  categories,
  cities,
  clusters,
  focus,
  initial,
  intent,
  type Listing,
  suggestions,
  validListing,
} from './domain';
import Geo from './Geo';
import ListingCard from './ListingCard';
import { serviceArt } from './art';

function Skeleton() {
  const { c } = useUI(), reduced = useReducedMotion(), opacity = useSharedValue(1);
  useEffect(() => {
    if (!reduced) opacity.value = withRepeat(withTiming(.4, { duration: 700 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, reduced]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View style={[{ height: 108, backgroundColor: c.paper, borderRadius: 18 }, fade]} />
  );
}
export default function Home() {
  const { c, t, ar } = useUI(), { profile } = useAuth(), { width } = useWindowDimensions();
  const wide = width >= 900, pad = wide ? 32 : 16, span = Math.min(width, 1280) - pad * 2;
  const offset = useSharedValue(0), reduced = useReducedMotion();
  const scroll = useAnimatedScrollHandler((e) => {
    offset.value = Math.max(0, Math.min(e.contentOffset.y, 300));
  });
  const parallax = useAnimatedStyle(() => ({
    transform: [{ translateY: reduced ? 0 : offset.value * .1 }],
  }));
  const Arrow = ar ? ArrowUpLeft : ArrowUpRight;
  const [city, setCity] = useState(0),
    [open, show] = useState(false),
    [query, type] = useState(''),
    [all, expand] = useState(false);
  const [camera, aim] = useState(initial),
    [viewport, move] = useState(initial),
    [offline, fallback] = useState(false);
  function choose(i: number) {
    const r = i ? focus(cities[i][2], cities[i][3]) : initial;
    setCity(i);
    show(false);
    aim({ ...r });
    move(r);
  }
  const area = JSON.stringify({
    ...bounds(viewport),
    x: city ? cities[city][3] : null,
    y: city ? cities[city][2] : null,
  });
  const [key, settle] = useState(area);
  useEffect(() => {
    const timer = setTimeout(() => settle(area), 350);
    return () => clearTimeout(timer);
  }, [area]);
  const { rows, error, loading, reload } = useRows<Listing>(key, async () => {
    const data = await read<Listing[]>(
      supabase.rpc('discover_cards', {
        ...JSON.parse(key),
        q: '',
        category: '',
        km: null,
        skip: 0,
      }),
    );
    if (!Array.isArray(data) || !data.every(validListing)) throw Error();
    return data.slice(0, 30);
  });
  const groups = useMemo(() => clusters(rows, viewport), [rows, viewport]);
  const popular = categories.map((cat) => ({
    cat,
    n: rows.filter((r) =>
      r.category_ids?.length ? r.category_ids.includes(cat[0]) : intent(r.specialty) === cat[0]
    ).length,
  })).filter((v) => v.n > 0).sort((a, b) => b.n - a.n).slice(0, 3);
  const best = [...rows].sort((a, b) =>
    (Number(b.rating) || 0) - (Number(a.rating) || 0) || b.review_count - a.review_count
  ).slice(0, 3);
  const search = (category = '', q = '', fromPreview = false) =>
    router.push({
      pathname: '/map',
      params: {
        city: String(city),
        category,
        q,
        preview: fromPreview
          ? [viewport.latitude, viewport.longitude, viewport.latitudeDelta, viewport.longitudeDelta]
            .map((n) => n.toFixed(5)).join(',')
          : '',
      },
    });
  const name = profile?.full_name?.trim().split(/\s+/)[0];
  const cols = wide ? 5 : width >= 610 ? 4 : 2;
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.bg }}>
      <Animated.ScrollView
        onScroll={scroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps='handled'
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          maxWidth: 1280,
          width: '100%',
          alignSelf: 'center',
          padding: pad,
          paddingTop: 12,
          gap: 18,
          paddingBottom: 50,
        }}
      >
        <Brand />
        <Animated.View
          entering={FadeInDown.duration(270).reduceMotion(ReduceMotion.System)}
          style={{
            borderRadius: 26,
            overflow: 'hidden',
            backgroundColor: '#080F19',
            minHeight: wide ? 318 : 264,
            padding: wide ? 36 : 17,
            justifyContent: 'space-between',
            gap: 20,
          }}
        >
          <Animated.View
            style={[{ position: 'absolute', inset: 0, alignItems: 'flex-end' }, parallax]}
          >
            <Image
              accessible={false}
              source={require('../../../assets/experience/workshop.jpg')}
              style={{
                width: wide ? '68%' : '100%',
                height: '100%',
                transform: [{ scaleX: ar ? 1 : -1 }],
              }}
            />
          </Animated.View>
          <LinearGradient
            colors={['#080F19F5', '#080F19C4', '#080F1900']}
            start={{ x: ar ? 1 : 0, y: 0 }}
            end={{ x: ar ? .38 : .62, y: 0 }}
            style={{ position: 'absolute', inset: 0 }}
          />
          <View style={{ alignItems: 'flex-start', gap: 8 }}>
            <Button
              title={cities[city][ar ? 0 : 1]}
              on={() => show(!open)}
              icon={<MapPin size={17} color={c.accent} />}
            />
            <Label color='#DDD2FF' bold size={wide ? 18 : 14}>
              {name ? t('أهلاً، ', 'Welcome, ') + name : t('أهلاً في مهنتي', 'Welcome to Mihnati')}
            </Label>
            <View style={{ maxWidth: wide ? '65%' : '70%' }}>
              <Label size={wide ? 38 : 23} bold color='white'>
                {t('شو بدّك تصلّح؟', 'What needs fixing?')}
              </Label>
            </View>
          </View>
          <View
            style={{
              flexDirection: 'row',
              gap: 6,
              alignItems: 'center',
              backgroundColor: c.input,
              borderRadius: 19,
              padding: 5,
              maxWidth: 580,
            }}
          >
            <Field
              value={query}
              onChangeText={type}
              maxLength={100}
              placeholder={t('جرّب «كهربائي» أو «نجار»', 'Try electrician or carpenter')}
              returnKeyType='search'
              onSubmitEditing={() => search('', query)}
              style={{ flex: 1, minWidth: 0, minHeight: 48, borderWidth: 0, paddingHorizontal: 10 }}
            />
            <Pressable
              accessibilityRole='button'
              accessibilityLabel={t('ابحث', 'Find services')}
              onPress={() => search('', query)}
              style={({ pressed }) => ({
                backgroundColor: c.primary,
                padding: 13,
                borderRadius: 15,
                opacity: pressed ? .7 : 1,
              })}
            >
              <Search color='white' size={22} />
            </Pressable>
          </View>
        </Animated.View>
        {(open || !!query.trim()) && (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {open
              ? cities.map((v, i) => (
                <Button
                  key={v[0]}
                  title={v[ar ? 0 : 1]}
                  primary={city === i}
                  on={() => choose(i)}
                />
              ))
              : suggestions(query).map((v) => (
                <Button
                  key={v[0]}
                  title={v[ar ? 1 : 2]}
                  on={() => search(v[0])}
                />
              ))}
          </View>
        )}
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12 }}>
          <Pressable
            accessibilityRole='button'
            onPress={() => router.push({ pathname: '/assistant', params: { q: query } })}
            style={({ pressed }) => ({ flex: wide ? 1 : undefined, opacity: pressed ? .8 : 1 })}
          >
            <LinearGradient
              colors={['#312252', '#14132C', '#080C19']}
              start={{ x: ar ? 1 : 0, y: 0 }}
              end={{ x: ar ? 0 : 1, y: 1 }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                borderRadius: 20,
                overflow: 'hidden',
                paddingHorizontal: 16,
                gap: 10,
                minHeight: 92,
                borderWidth: 1,
                borderColor: '#57447F',
              }}
            >
              <View style={{ flex: 1 }}>
                <Label bold size={18} color='white'>{t('مساعد مهنتي', 'Mihnati AI')}</Label>
                <Label size={13} color='#DCCFFF'>
                  {t('احكي، صوّر أو اكتب المشكلة', 'Speak, take a photo or describe the issue')}
                </Label>
              </View>
              <Image
                accessible={false}
                source={require('../../../assets/experience/ai.jpg')}
                style={{ width: 75, height: 75, borderRadius: 40 }}
              />
              <Arrow color='#DDCEFF' size={22} />
            </LinearGradient>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 8, flex: wide ? 1 : undefined }}>
            {([['/map', Map, t('الخريطة', 'Map')], ['/saved', Bookmark, t('المحفوظات', 'Saved')], [
              '/bookings',
              CalendarDays,
              t('حجوزاتي', 'Bookings'),
            ], ['/services', History, t('السجل', 'History')]] as const).map((
              [path, Icon, title],
            ) => (
              <Pressable
                key={path}
                accessibilityRole='button'
                onPress={() => path === '/map' ? search() : router.push(path)}
                style={({ pressed }) => ({
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  minHeight: 80,
                  borderRadius: 18,
                  backgroundColor: pressed ? c.tint : c.paper,
                })}
              >
                <Icon color={c.accent} size={23} />
                <Label bold size={12}>{title}</Label>
              </Pressable>
            ))}
          </View>
        </View>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Label bold size={22}>{t('الخدمات', 'Services')}</Label>
          <Button
            icon={<ChevronDown color={c.accent} size={17} />}
            title={all ? t('أقل', 'Less') : t('كل الفئات', 'All categories')}
            on={() => expand(!all)}
          />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {categories.slice(0, all ? 10 : wide ? 5 : 4).map(([id, arabic, english]) => {
            const [photo, Icon] = serviceArt(id)!;
            return (
              <Pressable
                key={id}
                accessibilityRole='button'
                onPress={() => search(id)}
                style={({ pressed }) => ({
                  width: Math.floor((span - 12 * (cols - 1)) / cols),
                  height: wide ? 174 : 128,
                  borderRadius: 20,
                  overflow: 'hidden',
                  transform: [{ scale: pressed ? .96 : 1 }],
                })}
              >
                <Image
                  accessible={false}
                  source={photo}
                  style={{ position: 'absolute', width: '100%', height: '100%' }}
                />
                <LinearGradient
                  colors={['#06091A00', '#06091A14', '#050818F8']}
                  style={{
                    flex: 1,
                    padding: 13,
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                  }}
                >
                  <View style={{ backgroundColor: '#0A0D20CB', padding: 8, borderRadius: 12 }}>
                    <Icon color='white' size={19} />
                  </View>
                  <Label bold size={wide ? 19 : 16} color='white'>{ar ? arabic : english}</Label>
                </LinearGradient>
              </Pressable>
            );
          })}
        </View>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <Label bold size={21}>{t('استكشف المنطقة', 'Explore the area')}</Label>
          <Button primary title={t('افتح الخريطة', 'Open map')} on={() => search('', '', true)} />
        </View>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>
          <View
            style={{
              height: wide ? 370 : 265,
              flex: wide ? 1 : undefined,
              overflow: 'hidden',
              borderRadius: 22,
            }}
          >
            <Geo
              camera={camera}
              groups={groups}
              move={move}
              failed={() => fallback(true)}
              selectCity={choose}
              pick={(g) => {
                const r = g[0];
                if (g.length === 1) {
                  router.push({ pathname: '/profile/[id]', params: { id: r.id } });
                } else aim(focus(r.latitude, r.longitude, viewport.latitudeDelta / 2));
              }}
            />
            {offline && (
              <View
                style={{
                  position: 'absolute',
                  bottom: 24,
                  alignSelf: 'center',
                  padding: 6,
                  borderRadius: 10,
                  backgroundColor: c.paper,
                }}
              >
                <Label size={12}>{t('خريطة تقريبية', 'Overview only')}</Label>
              </View>
            )}
          </View>
          <View style={{ flex: wide ? 1 : undefined, gap: 10 }}>
            <Label bold size={18}>{t('مهنيون في نطاق الخريطة', 'Professionals in view')}</Label>
            {loading ? <Skeleton /> : error
              ? (
                <Button
                  title={t('تعذّر التحميل · حاول مجددًا', 'Unable to load · Retry')}
                  on={reload}
                />
              )
              : !rows.length
              ? (
                <Label muted>
                  {t(
                    'لا نتائج هنا. حرّك الخريطة أو اختر مدينة أخرى.',
                    'No results here. Move the map or select another city.',
                  )}
                </Label>
              )
              : best.map((row) => <ListingCard key={row.id} row={row} />)}
            {city > 0 && rows.length > 0 && (
              <Label muted size={12}>
                {t('المسافات من مركز المدينة', 'Distances from the city centre')}
              </Label>
            )}
          </View>
        </View>
        {!!popular.length && (
          <>
            <Label bold size={19}>
              {t('الأكثر تكراراً في النتائج', 'Most common in these results')}
            </Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {popular.map(({ cat, n }) => (
                <Button
                  key={cat[0]}
                  on={() => search(cat[0], '', true)}
                  title={cat[ar ? 1 : 2] + ' · ' + n}
                />
              ))}
            </View>
          </>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}
