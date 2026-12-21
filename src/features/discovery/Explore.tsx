import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { List, LocateFixed, Map as MapIcon, MapPin, Sparkles } from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import { Brand, Button, Card, Field, Label, useAction, useUI } from '../ui';
import { supabase } from '../../lib/supabase';
import {
  bounds,
  categories,
  cities,
  clusters,
  focus,
  initial,
  intent,
  type Listing,
  type Point,
  previewRegion,
  suggestions,
  validListing,
} from './domain';
import Geo from './Geo';
import ListingCard from './ListingCard';
import { read } from '../data';

export default function Explore({ search = false }: { search?: boolean }) {
  const { t, c, ar } = useUI();
  const { width, height } = useWindowDimensions();
  const wide = width >= 850;
  const expandCategories = wide && height >= 780;
  const raw = useLocalSearchParams<
    { q?: string; category?: string; city?: string; preview?: string }
  >();
  const index = Math.max(0, cities.findIndex((_, i) => String(i) === raw.city));
  const preview = previewRegion(raw.preview);
  const start = preview ?? (index ? focus(cities[index][2], cities[index][3]) : initial);
  const params = {
    city: index,
    preview,
    q: typeof raw.q === 'string' ? raw.q.slice(0, 100) : '',
    category: categories.find((v) => v[0] === raw.category)?.[0] ?? '',
  };
  const [source, setSource] = useState(JSON.stringify(params));
  const [query, setQuery] = useState(params.q ?? ''),
    [category, setCategory] = useState(params.category ?? ''),
    [city, setCity] = useState(index),
    [open, show] = useState(false),
    [list, toggle] = useState(search);
  const [camera, aim] = useState(start),
    [viewport, move] = useState(start),
    [here, locate] = useState<Point>(),
    [km, radius] = useState<number | null>(null);
  const [selected, pick] = useState<Listing>(),
    [offset, page] = useState(0),
    [rows, setRows] = useState<Listing[]>([]),
    [more, next] = useState(false),
    [loading, wait] = useState(true),
    [error, fail] = useState(false),
    [retry, reload] = useState(0),
    [tiles, bad] = useState(false);
  const action = useAction();
  if (source !== JSON.stringify(params)) {
    setSource(JSON.stringify(params));
    choose(index);
    if (preview) center(preview);
    toggle(search);
    setQuery(params.q ?? '');
    setCategory(params.category ?? '');
  }
  const inferred = intent(query);
  const suggested = suggestions(query);
  const filters = suggested.length
    ? [...suggested, ...categories.filter((v) => !suggested.includes(v))]
    : categories;
  const args = JSON.stringify({
    ...bounds(viewport),
    q: inferred ? '' : query.trim(),
    category: inferred || category,
    x: here?.longitude ?? null,
    y: here?.latitude ?? null,
    km,
  });
  const [previous, remember] = useState(args);
  if (previous !== args) {
    remember(args);
    page(0);
    pick(undefined);
    setRows([]);
    next(false);
    wait(true);
    fail(false);
  }
  useEffect(() => {
    const ab = new AbortController();
    const timer = setTimeout(() => {
      wait(true);
      fail(false);
      read<Listing[]>(
        supabase.rpc('discover_cards', { ...JSON.parse(args), skip: offset }).abortSignal(
          ab.signal,
        ),
      ).then((result) => {
        if (ab.signal.aborted) return;
        if (!Array.isArray(result) || !result.every(validListing)) throw Error();
        setRows((old) =>
          Array.from(
            new Map([...(offset ? old : []), ...result.slice(0, 30)].map((row) => [row.id, row]))
              .values(),
          )
        );
        next(result.length > 30 && offset < 3000);
      }).catch(() => {
        if (!ab.signal.aborted) fail(true);
      }).finally(() => {
        if (!ab.signal.aborted) wait(false);
      });
    }, 350);
    return () => {
      ab.abort();
      clearTimeout(timer);
    };
  }, [args, offset, retry]);
  function center(r: typeof initial) {
    aim(r);
    move(r);
    pick(undefined);
  }
  function choose(i: number) {
    locate(undefined);
    setCity(i);
    show(false);
    radius(null);
    center(i ? focus(cities[i][2], cities[i][3]) : { ...initial });
  }
  function gps() {
    void action.run(async () => {
      if (!(await Location.requestForegroundPermissionsAsync()).granted) {
        show(true);
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const point = {
        latitude: Math.round(coords.latitude * 1000) / 1000,
        longitude: Math.round(coords.longitude * 1000) / 1000,
      };
      locate(point);
      center(focus(point.latitude, point.longitude));
      setCity(-1);
      show(false);
    });
  }
  function select(g: Listing[]) {
    if (g.length > 1 && viewport.latitudeDelta > .005) {
      center(focus(g[0].latitude, g[0].longitude, viewport.latitudeDelta / 4));
      return;
    }
    pick(g[0]);
    if (!list || wide) toggle(false);
  }
  const resetFilters = () => {
    setCategory('');
    setQuery('');
    choose(0);
  };
  const canReset = !!(city || query || category || km || viewport.latitudeDelta < 1);
  const status = error
    ? (
      <Button
        title={t('تعذّر تحميل النتائج · إعادة المحاولة', 'Could not load results · Retry')}
        on={() => reload((v) => v + 1)}
      />
    )
    : loading
    ? <ActivityIndicator color={c.accent} />
    : !rows.length
    ? (
      <View style={{ gap: 8 }}>
        <Label muted>
          {t(
            'لا نتائج هنا. جرّب منطقة أو خدمة أخرى.',
            'No matches here. Try another area or service.',
          )}
        </Label>
        {canReset && <Button title={t('عرض كل الخدمات', 'Show all services')} on={resetFilters} />}
      </View>
    )
    : null;
  const results = (
    <FlatList
      style={{ flex: 1 }}
      contentContainerStyle={{ gap: 10, padding: 16, paddingBottom: wide ? 24 : 96 }}
      data={rows}
      keyExtractor={(r) => r.id}
      renderItem={({ item }) => (
        <ListingCard
          row={item}
          on={() => {
            if (!wide) router.push({ pathname: '/profile/[id]', params: { id: item.id } });
            else select([item]);
          }}
        />
      )}
      ListFooterComponent={status ?? (more
        ? (
          <Button
            title={t('عرض المزيد', 'Load more')}
            on={() => {
              wait(true);
              page((n) => n + 30);
            }}
          />
        )
        : null)}
    />
  );
  const controls = (
    <View
      style={{
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 12,
        gap: 10,
        backgroundColor: c.paper,
      }}
    >
      <Brand />
      {wide && <Label bold size={23}>{t('اعثر على مهني قريب', 'Find a local professional')}</Label>}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Field
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setCategory('');
          }}
          maxLength={100}
          style={{ flex: 1 }}
          placeholder={t('خدمة، اسم أو بلدة…', 'Service, name or town…')}
          returnKeyType='search'
          onSubmitEditing={() => {
            show(false);
            toggle(true);
          }}
        />
        <Button
          title={city < 0 ? t('موقعي', 'Nearby') : cities[city][ar ? 0 : 1]}
          icon={<MapPin size={16} color={c.accent} />}
          on={() => show(!open)}
        />
      </View>
      {open
        ? (
          <ScrollView
            style={{ maxHeight: 180 }}
            contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}
          >
            <Button title={t('استخدم موقعي التقريبي', 'Use approximate location')} on={gps} />
            {cities.map((v, i) => <Button key={v[1]} title={v[ar ? 0 : 1]} on={() => choose(i)} />)}
          </ScrollView>
        )
        : (
          <ScrollView
            key={expandCategories ? 'grid' : 'strip'}
            horizontal={!expandCategories}
            style={expandCategories ? { maxHeight: 210 } : undefined}
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps='handled'
            contentContainerStyle={expandCategories
              ? { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }
              : { gap: 7 }}
          >
            {[['', 'الكل', 'All'], ...filters].map((v) => (
              <Button
                key={v[0]}
                title={v[ar ? 1 : 2]}
                primary={(inferred || category) === v[0]}
                on={() => {
                  setQuery('');
                  setCategory(v[0]);
                }}
              />
            ))}
          </ScrollView>
        )}
      {here && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {[null, 5, 20, 50].map((v) => (
            <Button
              key={String(v)}
              title={v ? v + t(' كم', ' km') : t('الكل', 'All')}
              primary={km === v}
              on={() => radius(v)}
            />
          ))}
        </View>
      )}
      {action.notice}
      {search && (
        <Button
          icon={<Sparkles size={17} color={c.accent} />}
          title={t('فهم الطلب بالذكاء الاصطناعي', 'Interpret with AI')}
          on={() => router.push({ pathname: '/assistant', params: { q: query } })}
        />
      )}
    </View>
  );
  return (
    <SafeAreaView
      edges={['top']}
      style={{ flex: 1, backgroundColor: c.bg, flexDirection: wide ? 'row' : 'column' }}
    >
      <View style={wide ? { width: 400, backgroundColor: c.bg } : {}}>
        {controls}
        {wide && results}
      </View>
      <View style={{ flex: 1 }}>
        {!wide && list ? results : (
          <>
            <Geo
              camera={camera}
              selectCity={choose}
              groups={clusters(rows, viewport)}
              selected={selected?.id}
              pick={select}
              move={move}
              marker={here}
              failed={() => bad(true)}
            />
            <View style={{ position: 'absolute', top: 14, start: 14, gap: 8 }}>
              <Button
                primary
                icon={<LocateFixed color='white' size={18} />}
                title={t('موقعي', 'Locate')}
                on={gps}
              />
            </View>
            {(tiles || selected || (!wide && status)) && (
              <View
                style={{
                  position: 'absolute',
                  bottom: wide ? 34 : 80,
                  start: wide ? 68 : 12,
                  end: 12,
                  gap: 8,
                }}
              >
                {tiles && !selected && (
                  <View
                    style={{
                      alignSelf: 'center',
                      backgroundColor: c.paper,
                      borderRadius: 18,
                      paddingHorizontal: 14,
                      paddingVertical: 6,
                    }}
                  >
                    <Label size={12} muted>
                      {t(
                        'خريطة تقريبية · تفاصيل الشوارع غير متاحة',
                        'Overview only · street tiles unavailable',
                      )}
                    </Label>
                  </View>
                )}
                {selected
                  ? (
                    <Animated.View
                      key={selected.id}
                      entering={FadeInDown.duration(200).reduceMotion(ReduceMotion.System)}
                      style={{ gap: 8 }}
                    >
                      <ListingCard row={selected} />
                      <Button
                        title={t('إغلاق', 'Close')}
                        on={() => pick(undefined)}
                      />
                    </Animated.View>
                  )
                  : !wide && status
                  ? <Card>{status}</Card>
                  : null}
              </View>
            )}
          </>
        )}
        {!wide && (
          <View style={{ position: 'absolute', bottom: 22, alignSelf: 'center' }}>
            <Button
              primary
              title={list ? t('الخريطة', 'Map') : t('القائمة', 'List')}
              icon={list ? <MapIcon color='white' size={18} /> : <List color='white' size={18} />}
              on={() => {
                aim(viewport);
                toggle(!list);
              }}
            />
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}
