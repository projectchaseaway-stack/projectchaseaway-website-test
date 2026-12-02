import { validateInquiry } from '../../src/lib/inquiry.ts';

interface Env {
  INQUIRY_MODE?: string;
  INQUIRY_ORIGIN?: string;
  TURNSTILE_SECRET_KEY?: string;
  INQUIRY_RATE_SALT?: string;
  RESEND_API_KEY?: string;
  INQUIRY_FROM?: string;
  INQUIRY_TO?: string;
  INQUIRY_LIMITS?: {
    get(key: string): Promise<string | null>;
    put(key: string, value: string, options: { expirationTtl: number }): Promise<void>;
  };
}

const respond = (status: number, payload: object) => Response.json(payload, {
  status, headers: { 'Cache-Control': 'no-store' },
});

async function rateKey(ip: string, salt: string) {
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + ip));
  return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function onRequest({ request, env }: { request: Request; env: Env }) {
  if (request.method !== 'POST') return respond(405, { message: 'Use the project inquiry form.' });
  if (env.INQUIRY_MODE !== 'live' || !env.INQUIRY_ORIGIN || !env.TURNSTILE_SECRET_KEY ||
      !env.RESEND_API_KEY || !env.INQUIRY_TO || !env.INQUIRY_FROM || !env.INQUIRY_LIMITS || !env.INQUIRY_RATE_SALT)
    return respond(503, { message: 'Inquiry delivery is currently unavailable.' });
  if (request.headers.get('Origin') !== env.INQUIRY_ORIGIN || new URL(request.url).origin !== env.INQUIRY_ORIGIN)
    return respond(403, { message: 'Open the form on the studio website.' });
  if (request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json')
    return respond(415, { message: 'Use the project inquiry form.' });

  const limit = 24000;
  const reader = request.body?.getReader();
  if (!reader) return respond(400, { message: 'The inquiry is empty.' });
  const decoder = new TextDecoder();
  let size = 0;
  let json = '';
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > limit) {
        await reader.cancel();
        return respond(413, { message: 'The inquiry exceeds the size limit.' });
      }
      json += decoder.decode(chunk.value, { stream: true });
    }
    json += decoder.decode();
  } catch { return respond(400, { message: 'Please submit the form again.' }); }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(json);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error();
  } catch { return respond(400, { message: 'Please submit the form again.' }); }
  const errors = validateInquiry(body);
  if (Object.keys(errors).length) return respond(422, { message: 'Check the highlighted fields.', errors });
  if (body.website || typeof body.token !== 'string' || !body.token || body.token.length > 2048)
    return respond(403, { message: 'Complete the security check and try again.' });

  try {
    const ip = request.headers.get('CF-Connecting-IP');
    if (!ip) return respond(503, { message: 'Inquiry delivery is temporarily unavailable.' });
    const key = await rateKey(ip, env.INQUIRY_RATE_SALT);
    const count = Number(await env.INQUIRY_LIMITS.get(key));
    if (count >= 5) return respond(429, { message: 'Please wait a minute before submitting again.' });
    await env.INQUIRY_LIMITS.put(key, String(count + 1), { expirationTtl: 60 });
    const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: body.token, remoteip: ip }),
    });
    const challenge = await verification.json() as { success?: boolean; hostname?: string; action?: string };
    if (!verification.ok || !challenge.success || challenge.action !== 'inquiry' || challenge.hostname !== new URL(env.INQUIRY_ORIGIN).hostname)
      return respond(403, { message: 'Complete the security check and try again.' });
    const fields = { fullName: 'Name', email: 'Work email', company: 'Company', country: 'Country', service: 'Service', budget: 'Budget (USD)', timeline: 'Timeline', description: 'Description' };
    const delivery = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.INQUIRY_FROM, to: [env.INQUIRY_TO], reply_to: body.email,
        subject: 'Chaseaway project inquiry', text: Object.entries(fields).map(([field, label]) => label + ': ' + body[field]).join('\n\n') }),
    });
    if (delivery.ok) return respond(202, { status: 'accepted', message: 'Thank you. Your inquiry has been accepted for delivery.' });
  } catch { /* Upstream details may contain sensitive data. */ }
  return respond(503, { message: 'We could not confirm delivery. Your details are still in the form.' });
}
