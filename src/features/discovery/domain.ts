export type Point = { latitude: number; longitude: number };
export type Region = Point & { latitudeDelta: number; longitudeDelta: number };
export type Listing = Point & {
  id: string;
  name: string;
  specialty: string;
  city: string;
  area: string;
  photo: string | null;
  rating: number | null;
  review_count: number;
  verified: boolean;
  price_value: string | null;
  category_ids?: string[];
  bookable?: boolean;
  meters?: number | null;
};
export type Provider = Listing & {
  phone: string;
  description: string;
  working_hours: string;
  category_ids: string[];
  slots: string[];
  publication: string;
  radius_km: number | null;
  business: boolean;
  gallery: string[];
  user_id?: string;
};
export const categories = [
  ['electric', 'كهرباء', 'Electrical', 'كهربائي electricity electrician wiring'],
  ['plumbing', 'سباكة', 'Plumbing', 'سباك مواسر مواسير plumber مياه'],
  ['appliances', 'صيانة أجهزة', 'Appliances', 'غسالة غسالات washer'],
  ['cars', 'سيارات', 'Automotive', 'ميكانيكي mechanic car'],
  ['tech', 'تقنية', 'Tech', 'هواتف phone computer'],
  ['ac', 'تكييف', 'Cooling', 'مكيف تبريد ac'],
  ['paint', 'دهان', 'Painting', 'ديكور paint'],
  ['carpentry', 'نجارة', 'Carpentry', 'نجار carpenter'],
  ['cleaning', 'تنظيف', 'Cleaning', 'نظافة cleaner'],
  ['moving', 'نقل', 'Moving', 'عفش movers'],
];
export const cities: [string, string, number, number][] = [
  ['فلسطين', 'Palestine', 31.75, 35.05],
  ['القدس', 'Jerusalem', 31.78, 35.22],
  ['رام الله والبيرة', 'Ramallah', 31.91, 35.21],
  ['نابلس', 'Nablus', 32.22, 35.26],
  ['الخليل', 'Hebron', 31.53, 35.1],
  ['غزة', 'Gaza', 31.5, 34.46],
  ['بيت لحم', 'Bethlehem', 31.7, 35.2],
  ['جنين', 'Jenin', 32.46, 35.3],
  ['طولكرم', 'Tulkarm', 32.31, 35.03],
  ['أريحا', 'Jericho', 31.86, 35.46],
  ['قلقيلية', 'Qalqilya', 32.19, 34.97],
  ['رفح', 'Rafah', 31.3, 34.25],
  ['خان يونس', 'Khan Younis', 31.35, 34.3],
  ['سلفيت', 'Salfit', 32.08, 35.18],
  ['طوباس', 'Tubas', 32.32, 35.37],
];
export function focus(latitude: number, longitude: number, span = .13): Region {
  return { latitude, longitude, latitudeDelta: span, longitudeDelta: span };
}
export const initial = focus(31.75, 35.05, 2.65);
export function fold(q: string) {
  return q.toLowerCase().trim().replace(/[أإآ]/g, 'ا').replace(/[ً-ْـ]/g, '').replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}
function closeWord(a: string, b: string) {
  if (a === b) return true;
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
}
export function suggestions(q: string) {
  const word = fold(q);
  if (!word) return [];
  return categories.filter((row) =>
    row.some((x) =>
      fold(x).split(' ').some((token) => token.startsWith(word) || closeWord(token, word))
    )
  );
}
export function intent(q: string) {
  const word = fold(q);
  if (!word) return undefined;
  const exact = categories.find((row) =>
    row.flatMap((x) => x.split(' ')).some((x) => fold(x) === word)
  );
  return exact?.[0];
}
export function validListing(value: unknown): value is Listing {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<Listing>;
  return (v.category_ids === undefined ||
    (Array.isArray(v.category_ids) && v.category_ids.every((x) => typeof x === 'string'))) &&
    typeof v.id === 'string' && v.id.length > 0 && typeof v.name === 'string' &&
    typeof v.city === 'string' && typeof v.specialty === 'string' &&
    typeof v.latitude === 'number' && Math.abs(v.latitude) <= 90 &&
    typeof v.longitude === 'number' && Math.abs(v.longitude) <= 180 &&
    Number.isInteger(v.review_count) &&
    (v.rating === null || typeof v.rating === 'number' && v.rating >= 1 && v.rating <= 5) &&
    (v.meters == null || Number.isFinite(v.meters) && v.meters >= 0);
}

export function bounds(r: Region) {
  return {
    w: Math.max(25, r.longitude - r.longitudeDelta / 2),
    e: Math.min(45, r.longitude + r.longitudeDelta / 2),
    s: Math.max(20, r.latitude - r.latitudeDelta / 2),
    n: Math.min(45, r.latitude + r.latitudeDelta / 2),
  };
}
export function clusters(rows: Listing[], r: Region) {
  const groups = new Map<string, Listing[]>();
  for (const row of rows) {
    const key = Math.floor(row.latitude * 10 / r.latitudeDelta) + ':' +
      Math.floor(row.longitude * 8 / r.longitudeDelta);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return Array.from(groups.values());
}
export type MapProps = {
  camera: Region;
  groups: Listing[][];
  selected?: string;
  move: (r: Region) => void;
  pick: (g: Listing[]) => void;
  failed: () => void;
  pin?: (p: Point) => void;
  marker?: Point;
  selectCity?: (index: number) => void;
};

/** Only the manually browsed preview is shareable. Do not put device GPS in route parameters. */
export function previewRegion(raw: unknown): Region | undefined {
  if (typeof raw !== 'string' || raw.length > 64) return;
  const parts = raw.split(',');
  if (parts.length !== 4 || parts.some((x) => !/^\d+(?:\.\d+)?$/.test(x))) return;
  const [latitude, longitude, latitudeDelta, longitudeDelta] = parts.map(Number);
  if (
    latitude < 27 || latitude > 36 || longitude < 31 || longitude > 39 || latitudeDelta < .0001 ||
    latitudeDelta > 10 || longitudeDelta < .0001 || longitudeDelta > 15
  ) return;
  return { latitude, longitude, latitudeDelta, longitudeDelta };
}
