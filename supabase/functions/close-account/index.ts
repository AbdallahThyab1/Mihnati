// Only a recently reauthenticated account can request its own deletion.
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
  const token = req.headers.get('Authorization'),
    base = Deno.env.get('SUPABASE_URL'),
    service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (req.method !== 'POST' || !token?.startsWith('Bearer ') || !base || !service) {
    return reply(400);
  }
  if (Deno.env.get('ACCOUNT_CLOSURE_ENABLED') !== 'true') return reply(503);
  try {
    if (
      Number(req.headers.get('content-length') ?? 999) > 64 ||
      await req.text() !== '{"confirm":"DELETE"}'
    ) return reply(400);
    const verified = await fetch(base + '/auth/v1/user', {
      headers: { Authorization: token, apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '' },
      signal: AbortSignal.timeout(5000),
    });
    if (!verified.ok) return reply(401);
    const user = await verified.json();
    if (!/^[a-f0-9-]{36}$/.test(user.id)) return reply(403);
    // Inspect AMR only after the Auth server has accepted this same access token.
    const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const now = Date.now() / 1000;
    if (
      claims.sub !== user.id ||
      !claims.amr?.some((a: { method: string; timestamp: number }) =>
        a.method === 'password' && a.timestamp >= now - 120 && a.timestamp <= now + 5
      )
    ) return reply(403);
    const response = await fetch(base + '/auth/v1/admin/users/' + user.id, {
      method: 'DELETE',
      headers: { apikey: service, Authorization: 'Bearer ' + service },
      signal: AbortSignal.timeout(10000),
    });
    return reply(response.ok ? 200 : 409);
  } catch {
    return reply(400);
  }
});
