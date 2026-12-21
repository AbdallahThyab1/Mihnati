import { Asset } from 'expo-asset';
import { useUI } from '../ui';
import './map.css';
import { useEffect, useRef } from 'react';
import type * as Leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { serviceArt } from './art';
import { cities, intent } from './domain';
import type { MapProps } from './domain';
export default function Geo(props: MapProps) {
  const { isDark: dark, ar } = useUI();
  const host = useRef<HTMLDivElement>(null),
    api = useRef<{ map: Leaflet.Map; L: typeof Leaflet; layer: Leaflet.LayerGroup } | null>(null),
    labels = useRef<(() => void) | null>(null),
    latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  }, [props]);
  useEffect(() => {
    labels.current?.();
  }, [ar]);
  const { groups, selected, camera, marker } = props;
  function aim() {
    const { latitude: a, longitude: b, latitudeDelta: d, longitudeDelta: e } =
      latest.current.camera;
    api.current?.map.fitBounds([[a - d / 2, b - e / 2], [a + d / 2, b + e / 2]], {
      animate: false,
    });
  }
  function draw() {
    if (!api.current) return;
    const { layer, L } = api.current;
    layer.clearLayers();
    const p = latest.current;
    for (const g of p.groups) {
      const row = g[0], el = document.createElement('span');
      el.textContent = g.length > 1 ? String(g.length) : '●';
      if (g.length === 1) {
        const photo = serviceArt(row.category_ids?.[0] ?? intent(row.specialty))?.[0];
        const src = row.photo?.startsWith('https://')
          ? row.photo
          : photo
          ? Asset.fromModule(photo).uri
          : undefined;
        if (src) {
          const img = document.createElement('img');
          img.alt = '';
          img.referrerPolicy = 'no-referrer';
          img.src = src;
          img.onerror = () => {
            el.textContent = '●';
          };
          el.replaceChildren(img);
        }
      }
      el.className = p.selected === row.id ? 'provider-dot chosen' : 'provider-dot';
      el.setAttribute('aria-hidden', 'true');
      L.marker([row.latitude, row.longitude], {
        title: g.length > 1 ? String(g.length) : row.name,
        icon: L.divIcon({ html: el, className: 'pin', iconSize: [40, 40] }),
      }).on('click', () => latest.current.pick(g)).addTo(layer);
    }
    if (p.marker) {
      L.circleMarker([p.marker.latitude, p.marker.longitude], {
        radius: 9,
        color: '#8761FF',
        fillOpacity: 1,
      }).addTo(layer);
    }
  }
  useEffect(() => {
    let active = true, observer: ResizeObserver | undefined;
    import('leaflet').then((L) => {
      if (!active || !host.current) return;
      const map = L.map(host.current, {
        minZoom: 6,
        maxZoom: 18,
        zoomSnap: .25,
        zoomControl: false,
        maxBounds: [[27, 31], [36, 39]],
        attributionControl: true,
        zoomAnimation: false,
        fadeAnimation: false,
        markerZoomAnimation: false,
      });
      api.current = { map, L, layer: L.layerGroup().addTo(map) };
      L.control.zoom({ position: 'bottomleft' }).addTo(map);
      map.attributionControl.setPrefix(false);
      let fallback = false;
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).on('tileerror', () => {
        if (!active || fallback) return;
        fallback = true;
        latest.current.failed();
        // Generalized public-domain geography is for orientation only.
        queueMicrotask(() => {
          if (active) map.removeLayer(tiles);
        });
        map.attributionControl.addAttribution('Natural Earth');
        import('./overview.json').then(({ default: overview }) => {
          if (!active) return;
          const paths = overview as {
            water: Leaflet.LatLngTuple[][];
            roads: Leaflet.LatLngTuple[][];
            highways: Leaflet.LatLngTuple[][];
          };
          for (const ring of paths.water) {
            L.polygon(ring, {
              interactive: false,
              className: 'overview-water',
              weight: 1,
              fillOpacity: 1,
            }).addTo(map);
          }
          for (const key of ['roads', 'highways'] as const) {
            L.polyline(paths[key], {
              interactive: false,
              className: 'overview-' + key,
              weight: key === 'roads' ? 1 : 2,
            }).addTo(map);
          }
        }).catch(() => {});

        const names = L.layerGroup().addTo(map);
        const relabel = () => {
          names.clearLayers();
          const occupied: Leaflet.Point[] = [];
          for (let index = 1; index < cities.length; index++) {
            const [ar, en, lat, lng] = cities[index];
            const point = map.latLngToLayerPoint([lat, lng]);
            if (
              occupied.some((p) => Math.abs(point.x - p.x) < 136 && Math.abs(point.y - p.y) < 32)
            ) continue;
            occupied.push(point);
            const tag = document.createElement('span');
            tag.textContent = '• ' + (host.current?.dataset.locale === 'ar' ? ar : en);
            tag.className = 'city-name';
            L.marker([lat, lng], {
              interactive: !!latest.current.selectCity,
              keyboard: !!latest.current.selectCity,
              title: host.current?.dataset.locale === 'ar' ? ar : en,
              icon: L.divIcon({
                html: tag,
                className: 'city-label',
                iconSize: [80, 20],
                iconAnchor: [40, -22],
              }),
            }).on('click', () => latest.current.selectCity?.(index)).addTo(names);
          }
        };
        labels.current = relabel;
        map.on('moveend', relabel);
        relabel();
      }).addTo(map);
      map.on('moveend', () => {
        const c = map.getCenter(), b = map.getBounds();
        latest.current.move({
          latitude: c.lat,
          longitude: c.lng,
          latitudeDelta: b.getNorth() - b.getSouth(),
          longitudeDelta: b.getEast() - b.getWest(),
        });
      });
      map.on(
        'click',
        (e) => latest.current.pin?.({ latitude: e.latlng.lat, longitude: e.latlng.lng }),
      );
      aim();
      draw();
      observer = new ResizeObserver(() => map.invalidateSize());
      observer.observe(host.current);
    }).catch(() => active && latest.current.failed());
    return () => {
      active = false;
      observer?.disconnect();
      api.current?.map.remove();
      labels.current = null;
      api.current = null;
    };
  }, []);
  useEffect(aim, [camera]);
  useEffect(draw, [groups, selected, marker]);
  return (
    <div
      className='mihnati-map'
      data-mode={dark ? 'dark' : 'light'}
      data-locale={ar ? 'ar' : 'en'}
      dir='ltr'
      ref={host}
      style={{
        flex: 1,
        minHeight: 0,
        zIndex: 0,
        backgroundColor: dark ? '#151F30' : '#E4EAF1',
      }}
    />
  );
}
