export const categories = [
  'electric',
  'plumbing',
  'ac',
  'tech',
  'cars',
  'appliances',
  'cleaning',
  'moving',
  'carpentry',
  'paint',
];
export function parseIntent(raw: string) {
  if (raw.length > 1200) return null;
  try {
    const value = JSON.parse(raw);
    if (
      !categories.includes(value.category) || typeof value.confidence !== 'number' ||
      value.confidence < .65 || value.confidence > 1
    ) return null;
    return { category: value.category as string };
  } catch {
    return null;
  }
}
export function validate(body: Record<string, unknown>) {
  if (body.consent !== true || typeof body.text !== 'string' || body.text.length > 500) return null;
  const text = body.text.trim().normalize('NFKC').replace(/[ً-ْـ]/g, '');
  if (!body.media) return text ? { text, media: null } : null;
  if (body.mediaConsent !== true || typeof body.media !== 'object') return null;
  const { data, mime } = body.media as Record<string, unknown>;
  if (
    typeof data !== 'string' || data.length > 2700000 || data.length < 16 ||
    !/^([a-zA-Z0-9+/]+)={0,2}$/.test(data)
  ) return null;
  const head = atob(data.slice(0, 16));
  if (mime === 'image/jpeg' && head.startsWith('\xff\xd8\xff')) {
    return { text, media: { type: 'image', mime_type: mime, data } };
  }
  if (
    (mime === 'audio/mp4' && head.slice(4, 8) === 'ftyp') ||
    (mime === 'audio/webm' && head.startsWith('\x1a\x45\xdf\xa3'))
  ) return { text, media: { type: 'audio', mime_type: mime, data } };
  return null;
}
