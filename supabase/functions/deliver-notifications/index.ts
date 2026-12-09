import { createClient } from 'npm:@supabase/supabase-js@2.75.0';
import { importPKCS8, SignJWT } from 'npm:jose@5.10.0';

type Delivery = {
  id: number;
  attempts: number;
  token: string;
  user_id: string;
  conversation_id: string;
  message_id: string | null;
};

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false }
});
let cached: { token: string; expires: number } | undefined;
async function accessToken(account: { client_email: string; private_key: string }) {
  if (cached && cached.expires > Date.now()) return cached.token;
  const url = 'https://oauth2.googleapis.com/token';
  const jwt = await new SignJWT({ scope: 'https://www.googleapis.com/auth/firebase.messaging' })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(account.client_email)
    .setAudience(url)
    .setIssuedAt()
    .setExpirationTime('55m')
    .sign(await importPKCS8(account.private_key, 'RS256'));
  const res = await fetch(url, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    }),
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) throw new Error('Sender authentication failed');
  const json = await res.json();
  cached = { token: json.access_token, expires: Date.now() + (json.expires_in - 60) * 1000 };
  return cached.token;
}

Deno.serve(async (request) => {
  const secret = Deno.env.get('PUSH_DISPATCH_SECRET');
  if (
    !secret ||
    request.method !== 'POST' ||
    request.headers.get('authorization') !== 'Bearer ' + secret
  )
    return new Response(null, { status: 403 });
  try {
    const account = JSON.parse(Deno.env.get('FCM_SERVICE_ACCOUNT')!);
    const bearer = await accessToken(account);
    const { data, error } = await db.rpc('claim_push_deliveries');
    if (error) throw error;
    const deliveries = data as Delivery[];
    const results = await Promise.allSettled(
      deliveries.map(async (job) => {
        const res = await fetch(
          'https://fcm.googleapis.com/v1/projects/' +
            encodeURIComponent(account.project_id) +
            '/messages:send',
          {
            method: 'POST',
            headers: { authorization: 'Bearer ' + bearer, 'content-type': 'application/json' },
            signal: AbortSignal.timeout(15000),
            body: JSON.stringify({
              message: {
                token: job.token,
                notification: {
                  title: 'DateJared',
                  body: job.message_id ? 'You have a new message.' : 'You have a new match.'
                },
                data: { recipient: job.user_id, conversation: job.conversation_id },
                android: {
                  priority: 'high',
                  ttl: '300s',
                  notification: { channel_id: 'dating_updates', tag: 'chat-' + job.conversation_id }
                }
              }
            })
          }
        );
        if (!res.ok) {
          const body = await res.json();
          if (
            body.error?.details?.some((d: { errorCode?: string }) => d.errorCode === 'UNREGISTERED')
          ) {
            const { error } = await db
              .from('push_devices')
              .delete()
              .eq('token', job.token)
              .eq('user_id', job.user_id);
            if (error) throw error;
          } else {
            if (res.status === 401) cached = undefined;
            throw new Error('Delivery deferred');
          }
        }
        const { error } = await db
          .from('push_deliveries')
          .delete()
          .eq('id', job.id)
          .eq('attempts', job.attempts);
        if (error) throw error;
      })
    );
    const deferred = results.filter((r) => r.status === 'rejected').length;
    if (deferred) console.warn('Deferred notification deliveries:', deferred);
    return Response.json({ processed: deliveries.length, deferred });
  } catch {
    return new Response('Notification delivery unavailable', { status: 503 });
  }
});
