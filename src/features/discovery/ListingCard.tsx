import { Image, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { BadgeCheck, ChevronLeft, ChevronRight, MapPin } from 'lucide-react-native';
import { Label, useUI } from '../ui';
import { serviceArt } from './art';
import { intent, type Listing } from './domain';
export default function ListingCard({ row, on }: { row: Listing; on?: () => void }) {
  const { c, t, ar } = useUI(), Arrow = ar ? ChevronLeft : ChevronRight;
  const Icon = serviceArt(row.category_ids?.[0] ?? intent(row.specialty))?.[1] ?? MapPin;
  return (
    <Pressable
      accessibilityRole='button'
      onPress={on ?? (() => router.push({ pathname: '/profile/[id]', params: { id: row.id } }))}
      style={({ pressed }) => ({
        padding: 14,
        borderRadius: 18,
        borderColor: c.line,
        borderWidth: 1,
        backgroundColor: c.paper,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        opacity: pressed ? .7 : 1,
      })}
    >
      {row.photo?.startsWith('https://')
        ? <Image source={{ uri: row.photo }} style={{ width: 52, height: 52, borderRadius: 15 }} />
        : (
          <View style={{ padding: 13, borderRadius: 17, backgroundColor: c.tint }}>
            <Icon color={c.accent} />
          </View>
        )}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Label bold size={17}>{row.name}</Label>
          {row.verified === true && (
            <BadgeCheck accessibilityLabel={t('موثّق', 'Verified')} color={c.accent} size={18} />
          )}
        </View>
        <Label>{row.specialty} · {row.city}</Label>
        {row.review_count > 0 && row.rating != null && (
          <Label muted>★ {row.rating} ({row.review_count})</Label>
        )}
        {row.bookable === true && (
          <Label size={12} color={c.accent}>
            {t('يقبل طلبات الحجز', 'Accepts booking requests')}
          </Label>
        )}
        {!!row.price_value && <Label bold color={c.accent}>{row.price_value}</Label>}
        {row.meters != null && (
          <Label muted>
            {(row.meters / 1000).toFixed(1)} {t('كم بخط مستقيم', 'km straight line')}
          </Label>
        )}
      </View>
      <Arrow size={19} color={c.soft} />
    </Pressable>
  );
}
