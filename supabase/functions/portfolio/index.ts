import { cleanJpeg } from './jpeg.ts';
const origin = Deno.env.get('APP_ORIGIN');
const headers = {
  'Access-Control-Allow-Origin': origin ?? 'null',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (status: number) => Response.json({ ok: status === 200 }, { status, headers });
Deno.serve(async (req) => {
  if (req.headers.has('origin') && req.headers.get('origin') !== origin) return reply(403);
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  const target = new URL(req.url).searchParams.get('listing');
  const token = req.headers.get('Authorization'),
    base = Deno.env.get('SUPABASE_URL'),
    service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (
    req.method !== 'POST' || !target || !/^[a-zA-Z0-9_-]{1,80}$/.test(target) ||
    !token?.startsWith('Bearer ') || !base || !service
  ) return reply(400);
  try {
    const slot = await fetch(base + '/rest/v1/rpc/reserve_photo', {
      method: 'POST',
      headers: {
        Authorization: token,
        apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ target }),
      signal: AbortSignal.timeout(5000),
    });
    if (!slot.ok) return reply(403);
    const path = await slot.json();
    if (
      typeof path !== 'string' || !path.startsWith(target + '/') ||
      !/^[-\w]+\/[a-f0-9-]{36}\.jpg$/.test(path)
    ) return reply(400);
    const reader = req.body?.getReader();
    if (!reader) return reply(400);
    const bytes = new Uint8Array(2000000);
    let offset = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (offset + value.length > bytes.length) {
        await reader.cancel();
        return reply(413);
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    const body = cleanJpeg(bytes.subarray(0, offset));
    const auth = { apikey: service, Authorization: 'Bearer ' + service };
    const upload = await fetch(base + '/storage/v1/object/portfolio/' + path, {
      method: 'POST',
      body,
      headers: { ...auth, 'Content-Type': 'image/jpeg' },
      signal: AbortSignal.timeout(15000),
    });
    if (!upload.ok) return reply(502);
    const update = await fetch(
      base + '/rest/v1/portfolio?status=eq.uploading&path=eq.' + encodeURIComponent(path),
      {
        method: 'PATCH',
        headers: { ...auth, 'Content-Type': 'application/json', Prefer: 'return=representation' },
        body: JSON.stringify({ status: 'pending' }),
        signal: AbortSignal.timeout(5000),
      },
    );
    return reply(update.ok && (await update.json()).length === 1 ? 200 : 502);
  } catch {
    return reply(400);
  }
});
