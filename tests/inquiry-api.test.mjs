import assert from 'node:assert/strict';
import test from 'node:test';
import { onRequest } from '../functions/api/inquiry.ts';

const origin = 'https://studio.example';
const form = {
  fullName: 'Example Person', email: 'example@example.com', company: 'Example', country: 'UK',
  service: 'Workflow improvement', budget: 'Still exploring', timeline: 'In 1–3 months',
  description: 'Reduce manual invoice handling.', consent: 'yes', token: 'sample-token',
};
function request(body, env, incomingOrigin = origin) {
  return onRequest({ request: new Request(origin + '/api/inquiry', {
    method: 'POST', headers: { Origin: incomingOrigin, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.55' },
    body: JSON.stringify(body),
  }), env });
}
const configured = {
  INQUIRY_MODE: 'live', INQUIRY_ORIGIN: origin, TURNSTILE_SECRET_KEY: 'mock', INQUIRY_RATE_SALT: 'mock',
  RESEND_API_KEY: 'mock', INQUIRY_FROM: 'form@example.com', INQUIRY_TO: 'studio@example.com',
  INQUIRY_LIMITS: { async get() { return null; }, async put() {} },
};
test('public endpoint stays closed until explicitly configured', async () => {
  assert.equal((await request(form, {})).status, 503);
});
test('rejects a different origin, oversized payloads, missing consent and honeypot submissions', async () => {
  assert.equal((await request(form, configured, 'https://other.example')).status, 403);
  assert.equal((await request({ ...form, description: 'x'.repeat(24000) }, configured)).status, 413);
  assert.equal((await request({ ...form, consent: '' }, configured)).status, 422);
  assert.equal((await request({ ...form, website: 'filled' }, configured)).status, 403);
});
test('rate limit applies before any challenge or provider call', async () => {
  const env = { ...configured, INQUIRY_LIMITS: { async get() { return '5'; }, async put() {} } };
  assert.equal((await request(form, env)).status, 429);
});
test('checks challenge binding and provider response before confirming acceptance', async t => {
  let accepted = false;
  let challengeMatches = false;
  let deliveryCalls = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.includes('siteverify')) return Response.json({ success: true, hostname: 'studio.example', action: challengeMatches ? 'inquiry' : 'other' });
    assert.equal(url, 'https://api.resend.com/emails');
    assert.equal(JSON.parse(options.body).reply_to, form.email);
    deliveryCalls++;
    return Response.json({}, { status: accepted ? 200 : 503 });
  });
  assert.equal((await request(form, configured)).status, 403);
  assert.equal(deliveryCalls, 0);
  challengeMatches = true;
  assert.equal((await request(form, configured)).status, 503);
  accepted = true;
  const result = await request(form, configured);
  assert.equal(result.status, 202);
  assert.equal((await result.json()).status, 'accepted');
});
