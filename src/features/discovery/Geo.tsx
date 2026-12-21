import { serviceArt } from './art';
import { intent } from './domain';
import { useUI } from '../ui';
import { Image, Platform, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import type { MapProps } from './domain';
import { useEffect, useRef } from 'react';
export default function Geo({ camera, groups, selected, move, pick, pin, marker }: MapProps) {
  const { isDark, c } = useUI();
  const map = useRef<MapView>(null);
  useEffect(() => map.current?.animateToRegion(camera, 0), [camera]);
  return (
    <MapView
      ref={map}
      userInterfaceStyle={isDark ? 'dark' : 'light'}
      customMapStyle={Platform.OS === 'android' && isDark ? night : undefined}
      style={{ flex: 1 }}
      initialRegion={camera}
      onRegionChangeComplete={move}
      onPress={(e) => pin?.(e.nativeEvent.coordinate)}
    >
      {groups.map((g) => (
        <Marker
          key={g[0].id}
          coordinate={g[0]}
          title={g.length > 1 ? String(g.length) : g[0].name}
          pinColor={selected === g[0].id ? '#916AFF' : '#6241CA'}
          onPress={() => pick(g)}
        >
          {g.length > 1
            ? (
              <View
                style={{
                  padding: 9,
                  minWidth: 42,
                  borderRadius: 30,
                  backgroundColor: c.primary,
                  borderColor: 'white',
                  borderWidth: 2,
                }}
              >
                <Text style={{ color: 'white', fontWeight: '700', textAlign: 'center' }}>
                  {g.length}
                </Text>
              </View>
            )
            : (
              <View
                style={{
                  padding: 3,
                  borderRadius: 26,
                  backgroundColor: selected === g[0].id ? c.accent : c.primary,
                }}
              >
                <Image
                  source={g[0].photo?.startsWith('https://')
                    ? { uri: g[0].photo }
                    : serviceArt(g[0].category_ids?.[0] ?? intent(g[0].specialty))?.[0] ??
                      require('../../../assets/brand/mark.png')}
                  style={{ width: 36, height: 36, borderRadius: 18 }}
                />
              </View>
            )}
        </Marker>
      ))}
      {marker && <Marker coordinate={marker} />}
    </MapView>
  );
}

const night = [
  { elementType: 'geometry', stylers: [{ color: '#192234' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#D6DBEB' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#101521' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#35435C' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#64588A' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0B1423' }] },
];
